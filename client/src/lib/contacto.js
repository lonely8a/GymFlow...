// Número de WhatsApp del gimnasio donde un administrador atiende las inscripciones.
// Se puede cambiar sin tocar el código con la variable VITE_WHATSAPP_REGISTRO (solo 9 dígitos, sin +51).
export const WHATSAPP_REGISTRO = (import.meta.env.VITE_WHATSAPP_REGISTRO || '994796610').replace(/\D/g, '');
export const WHATSAPP_VISIBLE = WHATSAPP_REGISTRO.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
