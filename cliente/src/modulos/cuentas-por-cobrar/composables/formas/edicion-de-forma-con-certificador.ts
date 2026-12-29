/** El formulario de una forma de venta con factura electrónica. Sin Vue. */
import type {
  ConexionParaLaForma,
  DatosDeFormaConCertificador,
  FormaConCertificador,
} from '../../servicios/formas-con-certificador.api';

export interface EdicionDeFormaConCertificador extends DatosDeFormaConCertificador {
  abierta: boolean;
  id: string | null;
  activa: boolean;
}

export const TIPOS_DE_FACTURA = [
  { valor: 'FACT', texto: 'FACT · Factura' },
  { valor: 'FCAM', texto: 'FCAM · Factura cambiaria' },
  { valor: 'FPEQ', texto: 'FPEQ · Factura de pequeño contribuyente' },
  { valor: 'FCAP', texto: 'FCAP · Cambiaria de pequeño contribuyente' },
  { valor: 'FARP', texto: 'FARP · Régimen pecuario y agropecuario' },
  { valor: 'FCRP', texto: 'FCRP · Cambiaria de régimen agropecuario' },
  { valor: 'FPEC', texto: 'FPEC · Pequeño contribuyente electrónico' },
  { valor: 'FCPC', texto: 'FCPC · Cambiaria de pequeño electrónico' },
];

const VACIA: EdicionDeFormaConCertificador = {
  abierta: false,
  id: null,
  activa: true,
  nombre: '',
  conexionId: '',
  tipoDte: 'FACT',
  localidadId: '',
  admiteCredito: false,
  aplicaATodasLasCajas: true,
  aplicaATodosLosUsuarios: true,
  cajas: [],
  usuarios: [],
};

export const edicionCerrada = (): EdicionDeFormaConCertificador => ({ ...VACIA, cajas: [], usuarios: [] });

export function edicionDeFormaConCertificador(forma?: FormaConCertificador): EdicionDeFormaConCertificador {
  const base = forma ? { ...forma, cajas: [...forma.cajas], usuarios: [...forma.usuarios] } : edicionCerrada();
  return { ...base, id: forma?.id ?? null, activa: forma?.activa ?? true, abierta: true };
}

export function datosDeLaForma(edicion: EdicionDeFormaConCertificador): DatosDeFormaConCertificador {
  const { abierta: _abierta, id: _id, activa: _activa, ...datos } = edicion;
  return { ...datos, nombre: datos.nombre.trim() };
}

export function erroresDeLaForma({ nombre, conexionId, localidadId }: EdicionDeFormaConCertificador) {
  const errores: Record<string, string> = {};
  if (!nombre.trim()) errores.nombre = 'Escriba el nombre de la forma.';
  if (!conexionId) errores.conexionId = 'Elija la conexión con su certificador.';
  if (!localidadId) errores.localidadId = 'Elija el establecimiento desde el que factura.';
  return errores;
}

/** Solo se factura con una conexión de operación activa; la que ya tenía la forma se muestra aunque no lo esté. */
export function opcionesDeConexion(conexiones: readonly ConexionParaLaForma[], actual: string) {
  return conexiones
    .filter((una) => (una.uso === 'operacion' && una.estado === 'activa') || una.id === actual)
    .map((una) => ({
      valor: una.id,
      texto: `${una.nombre} (${una.certificadorNombre})${una.esDePractica ? ' · práctica' : ''}`,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}
