import { randomUUID } from 'node:crypto';
import type { LineaDeAjusteEscrita, OrigenDeAjuste } from '../../../dominio/ajuste.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import type { SolicitudDeAjuste } from '../../dto/ajuste.dto.js';
import type { AjusteGuardado, LineaDeAjusteGuardada } from '../../puertos/repositorio-de-ajustes.js';

/** Un ajuste tal como se guarda al registrarlo: por aprobar, con las líneas en la unidad base y numeradas desde 1. */
export function ajusteNuevo(datos: {
  numero: number;
  origen: OrigenDeAjuste;
  solicitud: Pick<SolicitudDeAjuste, 'fecha' | 'bodegaId' | 'observaciones'>;
  lineas: readonly LineaDeAjusteEscrita[];
  creadoPor: string;
}): AjusteGuardado {
  const { numero, origen, solicitud, lineas, creadoPor } = datos;
  return {
    id: randomUUID(),
    numero,
    fecha: solicitud.fecha,
    bodegaId: solicitud.bodegaId,
    origen,
    conteoId: null,
    estado: 'por_aprobar',
    creadoPor,
    observaciones: textoOpcional(solicitud.observaciones, 'Observaciones', 500),
    lineas: lineas.map(lineaNueva),
  };
}

/** Una línea escrita como se guarda: aún sin archivo de soporte, y con el costo escrito de un sobrante si lo hay. */
const lineaNueva = ({ costoManual, ...linea }: LineaDeAjusteEscrita, indice: number): LineaDeAjusteGuardada => ({
  ...linea,
  id: randomUUID(),
  orden: indice + 1,
  soporteArchivoId: null,
  soporteFecha: linea.soporteFecha ?? null,
  costoTotal: costoManual,
  requiereFactura: false,
});
