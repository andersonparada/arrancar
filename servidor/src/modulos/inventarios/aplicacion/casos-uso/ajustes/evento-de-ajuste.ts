import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import { AjusteAprobado } from '../../../dominio/eventos.js';
import { conSoporteDeLaLinea } from '../../../dominio/soporte-de-faltante.js';
import { comunes } from '../../kardex/eventos-del-kardex.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import type { RenglonArmado } from './armador-de-renglones-de-ajuste.js';

export interface DatosDelEventoDeAjuste {
  empresaId: string;
  documento: DocumentoGuardado;
  /** Los movimientos del ajuste, en el mismo orden que sus renglones. */
  movimientos: readonly MovimientoDelKardex[];
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>;
  armados: readonly RenglonArmado[];
  ajuste: { id: string; numero: number };
  /** La variable de la empresa a dónde va el valor de un sobrante (INV-P11). */
  destinoDelSobrante: string;
}

function renglonDelEvento(armado: RenglonArmado, destinoDelSobrante: string) {
  const { linea, salidaCorregida: salida } = armado;
  return {
    causa: linea.causa,
    requiereFactura: armado.requiereFactura,
    conSoporte: conSoporteDeLaLinea(linea),
    destinoDelSobrante: linea.causa === 'sobrante' ? destinoDelSobrante : null,
    movimientoDeOrigenId: salida?.movimientoId ?? null,
    destinoOriginal: salida && {
      documentoId: salida.documentoId,
      clase: salida.claseDelDocumento,
      destino: salida.destino,
      conceptoDeGastoId: salida.conceptoDeGastoId,
      localidadId: salida.localidadId,
      departamentoId: salida.departamentoId,
      activoFijoId: salida.activoFijoId,
      causa: salida.causa ?? null,
      conSoporte: salida.conSoporte ?? null,
    },
  };
}

/** El evento de un ajuste aprobado (§9): cada renglón con su causa y, en los errores de registro, el destino que se revierte (V-6). */
export function eventoDeAjusteAprobado(datos: DatosDelEventoDeAjuste): AjusteAprobado {
  const { empresaId, documento, movimientos, articulos, armados, ajuste } = datos;
  const { renglones, ...encabezado } = comunes({ empresaId, documento, movimientos, articulos });
  return new AjusteAprobado({
    ...encabezado,
    ajusteId: ajuste.id,
    numeroDeAjuste: ajuste.numero,
    renglones: renglones.map((renglon, indice) => ({
      ...renglon,
      ...renglonDelEvento(armados[indice]!, datos.destinoDelSobrante),
    })),
  });
}
