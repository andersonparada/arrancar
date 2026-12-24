import { armarAuditoriaDeVentas, armarVentanas } from '../../dominio/reportes-de-ventas/auditoria.js';
import { RECURSOS_SENSIBLES_DE_VENTAS } from '../../recursos-sensibles.js';
import type { ConsultasDeAuditoriaDeVentas } from '../puertos/puertos-de-auditoria-de-ventas.js';
import { RECURSO_DE_CAJAS } from '../ve-todas-las-cajas.js';
import type { DefinicionDeReporte, PedidoDeReporte } from './definicion-de-reporte.js';

const VER_AUDITORIA = 'auditoria.ver';

const soloDe = ({ operador }: PedidoDeReporte) =>
  (operador.recursosAlcanceTotal ?? []).includes(RECURSO_DE_CAJAS) ? undefined : operador.usuarioId;

const PREFIJO = 'cuentas-por-cobrar.';

const permisosSobreLoSensible = ({ puede }: PedidoDeReporte): ReadonlySet<string> =>
  new Set(
    RECURSOS_SENSIBLES_DE_VENTAS.map(({ permisoParaVer }) => permisoParaVer).filter((permiso) =>
      puede(permiso.slice(PREFIJO.length)),
    ),
  );

/** La auditoría de Ventas y su historial de ventanas (§14.2); las dos piden `auditoria.ver`. */
export const reportesDeAuditoria = (auditoria: ConsultasDeAuditoriaDeVentas): DefinicionDeReporte[] => [
  {
    ruta: 'auditoria',
    titulo: 'Auditoría de Ventas',
    periodo: 'rango',
    permiso: VER_AUDITORIA,
    permisoDeLaRuta: VER_AUDITORIA,
    armar: async (pedido) => {
      const { usuarioId, cajaId, accion, recurso } = pedido.solicitud;
      const filtro = { ...pedido.rango, usuarioId, cajaId, accion, recurso, soloDe: soloDe(pedido) };
      const entradas = await auditoria.entradas({ ...filtro, permisos: permisosSobreLoSensible(pedido) });
      return armarAuditoriaDeVentas(entradas);
    },
  },
  {
    ruta: 'funciones-apagadas',
    titulo: 'Historial de funciones apagadas',
    periodo: 'rango',
    permiso: VER_AUDITORIA,
    permisoDeLaRuta: VER_AUDITORIA,
    armar: async ({ rango }) => armarVentanas(await auditoria.ventanas(rango)),
  },
];
