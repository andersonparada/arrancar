import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AnulacionDeRegistro } from '../../../dominio/anulacion-de-registro.js';
import { Baja } from '../../../dominio/baja.js';
import { BajaAnulada, BajaRegistrada } from '../../../dominio/eventos-de-salidas.js';
import type { Lote } from '../../../dominio/lote.js';
import { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import { soporteDeBaja } from '../../../dominio/soporte-de-baja.js';
import type { CausaDeBaja, TipoDeBaja } from '../../../dominio/tipos-de-salida.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import { exigirQueSePuedanAnular } from '../movimientos-de-lote/revision-de-anulacion.js';
import type { DependenciasDeSalidasDeLote } from './dependencias-de-bajas.js';

/** Cabezas de un lote que salen como baja. */
export interface SalidaDeCabezas {
  lote: Lote;
  categoria: string;
  cabezas: number;
  fecha: string;
  tipo: TipoDeBaja;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  claveDeCaptura: string | null;
  renglon: number;
  ventaId?: string | null;
  pesoKg?: string | null;
  observaciones?: string | null;
  /** El conteo en que faltaron. */
  conteoId?: string | undefined;
  /** Se forzó un retiro de carne vigente (con su auditoría). */
  retiroForzado?: boolean;
}

/** La línea del libro que acompaña a la baja. */
const lineaDe = (baja: Baja, salida: SalidaDeCabezas) => {
  const { lote, fecha, categoria, cabezas, claveDeCaptura, renglon, conteoId = null } = salida;
  return MovimientoDeLote.registrar(baja.instantanea().empresaId, {
    loteId: lote.id.valor,
    localidadId: lote.instantanea().localidadId,
    fecha,
    tipo: 'baja',
    categoria,
    cabezas,
    pesoTotalKg: null,
    detalle: null,
    bajaId: baja.id.valor,
    claveDeCaptura,
    renglon,
    conteoId,
  });
};

/**
 * Saca cabezas de un lote con su baja y su línea en el libro, y las devuelve al anularla. Corre dentro de la unidad de
 * trabajo del llamador, que bloqueó el lote y revisó el cierre, la fecha y el saldo.
 */
export class SalidasDeLote {
  constructor(private readonly dependencias: DependenciasDeSalidasDeLote) {}

  /** @throws BajaInvalida o MuerteSinCausa si los datos no cumplen las reglas del tipo de baja. */
  async registrar(operador: Operador, salida: SalidaDeCabezas): Promise<Baja> {
    const { repositorio, movimientos } = this.dependencias;
    const { lote, claveDeCaptura, renglon, retiroForzado, conteoId, ...datos } = salida;
    const completos = { ventaId: null, pesoKg: null, observaciones: null, ...datos };
    const baja = Baja.registrar(
      Identificador.desde(operador.empresaId),
      { ...completos, animalId: null, loteId: lote.id.valor },
      retiroForzado ?? false,
    );
    await repositorio.agregar(baja);
    await movimientos.agregar([lineaDe(baja, salida)]);
    await this.publicar(operador, { baja, lote, evento: BajaRegistrada });
    return baja;
  }

  /**
   * Anula la baja y su línea del libro (las cabezas vuelven al lote) y deja la baja como estaba en la auditoría.
   * @throws LoteCerrado, AnteriorAUnTraslado, CambioSinEfecto o MotivoMuyCorto.
   */
  async anular(operador: Operador, baja: Baja, anulacion: AnulacionDeRegistro): Promise<void> {
    const { repositorio, movimientos, lotes, consultas, auditoria } = this.dependencias;
    const { id, loteId } = baja.instantanea();
    await movimientos.bloquear([loteId!]);
    const lote = await loteExistente(lotes, loteId!);
    lote.exigirAbierto();
    const anterior = await consultas.obtener(id.valor);
    baja.anular(anulacion);
    await repositorio.guardar(baja);
    const linea = await movimientos.deLaBaja(id.valor);
    if (linea) {
      await exigirQueSePuedanAnular({ movimientos }, [linea]);
      linea.anular(anulacion);
      await movimientos.guardarAnulacion([linea]);
    }
    const { motivoDeAnulacion: motivo } = baja.instantanea();
    await auditoria.registrar({ recurso: 'ganaderia.bajas', registroId: id.valor, accion: 'anular', anterior, motivo });
    await this.publicar(operador, { baja, lote, evento: BajaAnulada });
  }

  private publicar(
    operador: Operador,
    datos: { baja: Baja; lote: Lote; evento: typeof BajaRegistrada | typeof BajaAnulada },
  ): Promise<void> {
    const { baja, lote, evento: Evento } = datos;
    const { id, fecha, tipo, causa, cabezas, ventaId, pesoKg } = baja.instantanea();
    const { especie, localidadId, propiedad } = lote.instantanea();
    const evento = new Evento({
      empresaId: operador.empresaId,
      localidadId,
      fecha,
      bajaId: id.valor,
      loteId: lote.id.valor,
      especie,
      cabezas,
      tipo,
      ...(causa === null ? {} : { causa }),
      ...(ventaId === null ? {} : { ventaId }),
      ...(pesoKg === null ? {} : { pesoKg }),
      soporte: soporteDeBaja({ tipo, causa }, []),
      propiedad: propiedad!,
    });
    return this.dependencias.publicadorDeEventos.publicar([evento]);
  }
}
