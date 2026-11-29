const d = require('../src/lib/dominio');

describe('calcularVencimiento', () => {
  it('cuenta el día de inicio (plan 30 días)', () => {
    expect(d.calcularVencimiento('2026-01-01', 30)).toBe('2026-01-30');
  });
  it('cruza fin de mes y año bisiesto', () => {
    expect(d.calcularVencimiento('2028-02-01', 30)).toBe('2028-03-01');
    expect(d.calcularVencimiento('2026-12-15', 30)).toBe('2027-01-13');
  });
  it('rechaza duraciones inválidas y fechas inexistentes', () => {
    expect(() => d.calcularVencimiento('2026-01-01', 0)).toThrow();
    expect(() => d.calcularVencimiento('2026-02-30', 30)).toThrow();
  });
});

describe('inicioRenovacion', () => {
  it('continúa después de la membresía vigente', () => {
    expect(d.inicioRenovacion('2026-03-10', '2026-03-15')).toBe('2026-03-16');
  });
  it('empieza hoy si ya venció o no tiene membresía', () => {
    expect(d.inicioRenovacion('2026-03-10', '2026-03-01')).toBe('2026-03-10');
    expect(d.inicioRenovacion('2026-03-10', null)).toBe('2026-03-10');
  });
});

describe('validarDocumento', () => {
  it('DNI de 8 dígitos', () => {
    expect(d.validarDocumento('DNI', '72345678')).toBe(true);
    expect(d.validarDocumento('DNI', '1234567')).toBe(false);
    expect(d.validarDocumento('DNI', '12345abc')).toBe(false);
  });
  it('CE alfanumérico de 9 a 12', () => {
    expect(d.validarDocumento('CE', '001234567')).toBe(true);
    expect(d.validarDocumento('CE', '123')).toBe(false);
  });
  it('RUC con dígito verificador', () => {
    expect(d.validarDocumento('RUC', '20100047218')).toBe(true);
    expect(d.validarDocumento('RUC', '20100047219')).toBe(false);
    expect(d.validarDocumento('RUC', '3010004721')).toBe(false);
  });
  it('tipo desconocido', () => {
    expect(d.validarDocumento('XYZ', '72345678')).toBe(false);
  });
});

describe('validarCodigoOperacion', () => {
  it('Yape = 8 dígitos', () => {
    expect(d.validarCodigoOperacion('yape', '12345678')).toBe(true);
    expect(d.validarCodigoOperacion('yape', '1234')).toBe(false);
  });
  it('Plin y transferencia', () => {
    expect(d.validarCodigoOperacion('plin', '1234567890')).toBe(true);
    expect(d.validarCodigoOperacion('transferencia', 'BCP123456')).toBe(true);
    expect(d.validarCodigoOperacion('transferencia', 'ab')).toBe(false);
  });
  it('efectivo no lleva código', () => {
    expect(d.validarCodigoOperacion('efectivo', '')).toBe(true);
    expect(d.validarCodigoOperacion('efectivo', '12345678')).toBe(false);
  });
});

describe('estadoMembresia y morosidad', () => {
  const hoy = '2026-05-10';
  it('vigente, vencida, congelada, sin membresía', () => {
    expect(d.estadoMembresia({ estado: 'activa', fecha_inicio: '2026-05-01', fecha_fin: '2026-05-30' }, hoy)).toBe('vigente');
    expect(d.estadoMembresia({ estado: 'activa', fecha_inicio: '2026-04-01', fecha_fin: '2026-04-30' }, hoy)).toBe('vencida');
    expect(d.estadoMembresia({ estado: 'congelada', fecha_inicio: '2026-05-01', fecha_fin: '2026-05-30' }, hoy)).toBe('congelada');
    expect(d.estadoMembresia(null, hoy)).toBe('sin_membresia');
  });
  it('vence hoy sigue vigente', () => {
    expect(d.estadoMembresia({ estado: 'activa', fecha_inicio: '2026-04-11', fecha_fin: hoy }, hoy)).toBe('vigente');
  });
  it('tasa de morosidad con un decimal', () => {
    expect(d.tasaMorosidad(25, 200)).toBe(12.5);
    expect(d.tasaMorosidad(1, 3)).toBe(33.3);
    expect(d.tasaMorosidad(0, 0)).toBe(0);
  });
});

describe('hoyLima', () => {
  it('usa UTC-5', () => {
    expect(d.hoyLima(new Date('2026-05-10T03:00:00Z'))).toBe('2026-05-09');
    expect(d.hoyLima(new Date('2026-05-10T05:00:00Z'))).toBe('2026-05-10');
  });
});
