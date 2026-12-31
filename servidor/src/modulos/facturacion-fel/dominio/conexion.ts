import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export const USOS_DE_CONEXION = ['operacion', 'pruebas'] as const;
export type UsoDeConexion = (typeof USOS_DE_CONEXION)[number];
export type EstadoDeConexion = 'borrador' | 'activa' | 'solo_consulta' | 'cerrada';

/** La relación de una empresa con su certificador. No se borra: se cierra. */
export interface Conexion {
  id: string;
  nombre: string;
  certificador: string;
  uso: UsoDeConexion;
  esDePractica: boolean;
  estado: EstadoDeConexion;
  nitDelEmisor: string | null;
  detenidaEn: Date | null;
  motivoDeDetencion: string | null;
  probadaEn: Date | null;
  resultadoDeLaPrueba: string | null;
  fechaDelContrato: string | null;
}

/** Las notas corrigen un documento ya certificado: salen por la conexión que lo certificó (N4). */
export const TIPOS_DE_NOTA: readonly string[] = ['NCRE', 'NDEB', 'NABN'];

export const PRUEBA_CORRECTA = 'correcta';
export const CLAVE_DEL_SIMULADOR = 'simulador';

/** La conexión no está en condiciones de hacer lo que se pide. */
export class ConexionNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'conexion_no_disponible';
}

export class CredencialesNoValidas extends DatoInvalido {
  readonly codigo = 'credenciales_no_validas';
}

export class ConexionConSolicitudesSinResolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'conexion_con_solicitudes_sin_resolver';

  constructor() {
    super('Hay facturas sin terminar de certificar con esta conexión: resuélvalas antes de cerrarla.');
  }
}

export class ConexionConRechazadasSinResolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'conexion_con_rechazadas_sin_resolver';

  constructor(cuantas: number) {
    super(
      `Facturas rechazadas sin resolver con esta conexión: ${cuantas}. Corríjalas, sustitúyalas o anule su venta, ` +
        'o active otra conexión y pase a ella las formas de venta.',
    );
  }
}

export function exigirEstado({ estado }: Conexion, admitidos: readonly EstadoDeConexion[], accion: string): void {
  if (!admitidos.includes(estado)) {
    throw new ConexionNoDisponible(`Una conexión en estado «${estado.replace('_', ' ')}» no se puede ${accion}.`);
  }
}

export const esDeLaEmpresa = (certificador: string, esDePractica: boolean): boolean =>
  (certificador === CLAVE_DEL_SIMULADOR) === esDePractica;

/**
 * La factura de prueba solo sale por una conexión de pruebas sin cerrar de un certificador con dirección de pruebas
 * aparte: sin eso, una «prueba» podría certificarse de verdad.
 */
export const admiteFacturaDePrueba = (
  { estado, uso }: Pick<Conexion, 'estado' | 'uso'>,
  separaAmbientes: string | undefined,
): boolean => estado !== 'cerrada' && uso === 'pruebas' && separaAmbientes === 'por_direccion';

/** El simulador es de las empresas de práctica, y estas no usan otro. */
export function exigirCertificadorDeLaEmpresa(certificador: string, esDePractica: boolean): void {
  if (esDeLaEmpresa(certificador, esDePractica)) return;
  throw new ConexionNoDisponible(
    esDePractica
      ? 'Una empresa de práctica solo usa el certificador simulado.'
      : 'El certificador simulado es solo para empresas de práctica.',
  );
}

export interface SituacionParaActivar {
  faltanCredenciales: readonly string[];
  nitDeLaEmpresa: string | null;
}

/** Las puertas comunes: probada, con sus credenciales y con el NIT de la empresa. @returns el NIT que queda fijo. */
export function exigirPuedeActivarse(conexion: Conexion, situacion: SituacionParaActivar): string {
  exigirEstado(conexion, ['borrador', 'solo_consulta'], 'activar');
  const { faltanCredenciales, nitDeLaEmpresa } = situacion;
  if (faltanCredenciales.length > 0) {
    throw new ConexionNoDisponible(`Falta guardar: ${faltanCredenciales.join(', ')}.`);
  }
  if (conexion.resultadoDeLaPrueba !== PRUEBA_CORRECTA) {
    throw new ConexionNoDisponible('Primero use «Probar» y que la conexión responda.');
  }
  if (!nitDeLaEmpresa || nitDeLaEmpresa === 'CF') {
    throw new ConexionNoDisponible('La empresa necesita su NIT para facturar.');
  }
  if (conexion.nitDelEmisor && conexion.nitDelEmisor !== nitDeLaEmpresa) {
    throw new ConexionNoDisponible('El NIT de la empresa no es el de esta conexión: cree una nueva.');
  }
  return nitDeLaEmpresa;
}
