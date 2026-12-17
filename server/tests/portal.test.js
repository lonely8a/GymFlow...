const p = require('../src/lib/portal');

// Helper: instante UTC a partir de hora de Lima (Lima = UTC-5)
const lima = (fecha, hhmm) => new Date(`${fecha}T${hhmm}:00-05:00`);
const reg = (fecha, hhmm, resultado = 'permitido', motivo = null) => ({ fecha_hora: lima(fecha, hhmm), resultado, motivo });

describe('aLima', () => {
  it('convierte UTC a hora de Lima, incluso cuando cambia el día', () => {
    expect(p.aLima('2026-12-17T01:30:00Z')).toEqual({ fecha: '2026-12-16', hora: '20:30', h: 20 });
    expect(p.aLima('2026-12-16T12:05:00Z')).toEqual({ fecha: '2026-12-16', hora: '07:05', h: 7 });
  });
  it('acepta Date y rechaza valores inválidos', () => {
    expect(p.aLima(lima('2026-03-01', '06:00')).hora).toBe('06:00');
    expect(() => p.aLima('no-es-fecha')).toThrow();
  });
});

describe('inicioSemana', () => {
  it('devuelve el lunes de la semana', () => {
    expect(p.inicioSemana('2026-12-16')).toBe('2026-12-14'); // miércoles
    expect(p.inicioSemana('2026-12-14')).toBe('2026-12-14'); // lunes
    expect(p.inicioSemana('2026-12-20')).toBe('2026-12-14'); // domingo
  });
});

describe('resumenAsistencias', () => {
  const hoy = '2026-12-16'; // miércoles

  it('sin registros devuelve valores vacíos', () => {
    const r = p.resumenAsistencias([], hoy);
    expect(r.ingresoHoy).toBeNull();
    expect(r.ultimaVisita).toBeNull();
    expect(r.horaHabitual).toBeNull();
    expect(r.visitasMes).toBe(0);
    expect(r.rachaSemanas).toBe(0);
  });

  it('detecta el ingreso de hoy y usa el primero si escaneó dos veces', () => {
    const r = p.resumenAsistencias([reg(hoy, '19:40'), reg(hoy, '18:42')], hoy);
    expect(r.ingresoHoy).toBe('18:42');
    expect(r.visitasMes).toBe(1);
  });

  it('cuenta visitas por día distinto dentro del mes y no cuenta denegados', () => {
    const r = p.resumenAsistencias(
      [reg('2026-12-01', '18:00'), reg('2026-12-03', '18:10'), reg('2026-12-03', '18:15'), reg('2026-11-30', '18:00'), reg('2026-12-05', '18:00', 'denegado', 'Membresía vencida')],
      hoy
    );
    expect(r.visitasMes).toBe(2);
    expect(r.denegados30d).toBe(1);
    expect(r.ultimoIntento).toEqual({ fecha: '2026-12-05', hora: '18:00', resultado: 'denegado', motivo: 'Membresía vencida' });
    expect(r.ultimaVisita).toEqual({ fecha: '2026-12-03', hora: '18:10' });
  });

  it('calcula la hora habitual solo con 3 o más días de datos', () => {
    const pocos = p.resumenAsistencias([reg('2026-12-01', '18:00'), reg('2026-12-02', '18:00')], hoy);
    expect(pocos.horaHabitual).toBeNull();
    const r = p.resumenAsistencias(
      [reg('2026-12-01', '18:20'), reg('2026-12-02', '18:50'), reg('2026-12-03', '07:10'), reg('2026-12-04', '18:05')],
      hoy
    );
    expect(r.horaHabitual).toEqual({ desde: '18:00', hasta: '19:00', veces: 3, de: 4 });
  });

  it('calcula el promedio semanal sobre las últimas 4 semanas', () => {
    const regs = ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-11'].map((d) => reg(d, '18:00'));
    expect(p.resumenAsistencias(regs, hoy).promedioSemanal).toBe(1.5);
  });

  it('cuenta la racha de semanas seguidas y no la pierde si la semana actual aún no tiene ingresos', () => {
    // semana actual: lunes 14. Hoy es miércoles sin ingresos aún.
    const regs = [reg('2026-12-09', '18:00'), reg('2026-12-02', '18:00'), reg('2026-11-25', '18:00')];
    expect(p.resumenAsistencias(regs, hoy).rachaSemanas).toBe(3);
    // se corta si falta una semana intermedia
    const corte = [reg('2026-12-09', '18:00'), reg('2026-11-25', '18:00')];
    expect(p.resumenAsistencias(corte, hoy).rachaSemanas).toBe(1);
    // con ingreso esta semana suma una más
    expect(p.resumenAsistencias([reg(hoy, '18:00'), ...regs], hoy).rachaSemanas).toBe(4);
  });
});

describe('progresoMembresia', () => {
  it('calcula el avance de un plan de 30 días', () => {
    expect(p.progresoMembresia('2026-12-01', '2026-12-30', '2026-12-16')).toEqual({ total: 30, transcurridos: 16, restantes: 14, porcentaje: 53 });
  });
  it('limita al 100 % cuando ya venció y devuelve restantes negativos', () => {
    const r = p.progresoMembresia('2026-11-01', '2026-11-30', '2026-12-16');
    expect(r.porcentaje).toBe(100);
    expect(r.restantes).toBe(-16);
  });
  it('queda en 0 si la membresía empieza en el futuro y devuelve null sin fechas', () => {
    expect(p.progresoMembresia('2026-12-20', '2027-01-18', '2026-12-16').transcurridos).toBe(0);
    expect(p.progresoMembresia(null, null, '2026-12-16')).toBeNull();
  });
});

describe('enmascararDocumento', () => {
  it('oculta el centro del documento', () => {
    expect(p.enmascararDocumento('72345678')).toBe('72••••78');
    expect(p.enmascararDocumento('123')).toBe('•••');
    expect(p.enmascararDocumento(null)).toBe('');
  });
});
