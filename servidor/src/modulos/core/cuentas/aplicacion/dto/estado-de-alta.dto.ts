/** Una clave de configuración requerida y si la empresa (o la cuenta, o la instalación) ya le puso valor. Nunca el valor. */
export interface RequeridaDeEmpresaDto {
  clave: string;
  descripcion: string;
  definida: boolean;
}

/** Lo requerido de una empresa activa de la cuenta. */
export interface EmpresaEnAltaDto {
  empresaId: string;
  requeridas: RequeridaDeEmpresaDto[];
}

/** Un estado de la instalación entera (cifras de ley, monedas) que no depende de la cuenta. */
export interface EstadoDeInstalacionDto {
  clave: string;
  descripcion: string;
  /** Solo los `pendiente` cuentan en «Faltan N datos»; los `informativo` se muestran sin ícono de pendiente. */
  tipo: 'pendiente' | 'informativo';
  lista: boolean;
}

/**
 * Lo que soporte debe dejar listo al dar de alta una cliente (guía de Plataforma). Solo sí o no: ninguna clave trae
 * su valor. El contacto es informativo (propio de la cuenta o el general de la instalación), no un pendiente.
 */
export interface EstadoDeAltaDto {
  modulos: { clave: string; nombre: string; activo: boolean }[];
  empresas: EmpresaEnAltaDto[];
  contacto: { propio: boolean; general: boolean };
  instalacion: EstadoDeInstalacionDto[];
}
