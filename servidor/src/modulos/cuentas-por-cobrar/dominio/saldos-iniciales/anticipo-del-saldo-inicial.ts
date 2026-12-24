import { exigirDteEnReciboDeCobro, revisarAnticipo, type DatosDeAnticipo } from '../cobros/anticipos.js';
import type { ClaseDeRecibo } from '../cobros/clases-de-recibo.js';
import { DatoDeSaldoInicialInvalido } from './errores.js';

/** «¿Es un anticipo?» de un saldo a favor inicial; en la base, «ninguno» es la naturaleza nula. */
export const ANTICIPO_DE = ['ninguno', 'bien', 'servicio'] as const;
export type AnticipoDe = (typeof ANTICIPO_DE)[number];

/** Lo que se escribe de un anticipo recibido antes de la fecha de inicio. */
export interface AnticipoDelSaldoPedido {
  anticipoDe?: AnticipoDe | null | undefined;
  /** Solo de un servicio, y obligatoria: puede ser anterior a la fecha de inicio. */
  fechaPactadaDePrestacion?: string | null | undefined;
  /** El recibo de anticipo, solo de servicios: autorización, serie y número, los tres o ninguno. */
  autorizacionDelAnticipo?: string | null | undefined;
  serieDelAnticipo?: string | null | undefined;
  numeroDelAnticipo?: string | null | undefined;
}

const DATOS_DEL_RECIBO = ['autorizacionDelAnticipo', 'serieDelAnticipo', 'numeroDelAnticipo'] as const;
const DATOS_DE_UN_SERVICIO = ['fechaPactadaDePrestacion', ...DATOS_DEL_RECIBO] as const;

const escrito = (valor: string | null | undefined): string | undefined => valor?.trim() || undefined;

/** @throws DatoDeSaldoInicialInvalido si se escribió algo que solo lleva un anticipo. */
export function exigirSinDatosDeAnticipo(pedido: AnticipoDelSaldoPedido): void {
  if (pedido.anticipoDe) {
    throw new DatoDeSaldoInicialInvalido('anticipoDe', 'Solo un saldo a favor dice si es un anticipo.');
  }
  exigirSinDatosDelServicio(pedido);
}

function exigirSinDatosDelServicio(pedido: AnticipoDelSaldoPedido): void {
  const sobra = DATOS_DE_UN_SERVICIO.find((campo) => escrito(pedido[campo]) !== undefined);
  if (sobra) throw new DatoDeSaldoInicialInvalido(sobra, 'Ese dato es solo de un anticipo por un servicio.');
}

function exigirDatosDelServicio(pedido: AnticipoDelSaldoPedido): void {
  if (!pedido.fechaPactadaDePrestacion) {
    throw new DatoDeSaldoInicialInvalido(
      'fechaPactadaDePrestacion',
      'Un anticipo de servicio lleva la fecha en que se pactó prestarlo.',
    );
  }
  const escritos = DATOS_DEL_RECIBO.filter((campo) => escrito(pedido[campo]) !== undefined);
  if (escritos.length > 0 && escritos.length < DATOS_DEL_RECIBO.length) {
    throw new DatoDeSaldoInicialInvalido(
      'autorizacionDelAnticipo',
      'El recibo de anticipo se identifica con su autorización, serie y número: escriba los tres o ninguno.',
    );
  }
}

/**
 * Los datos del anticipo de un saldo a favor inicial, o `null` si no lo es (o el Excel no lo dijo). El dinero ya entró:
 * se revisa como aviso aunque la empresa exija factura por los anticipos de bienes.
 * @throws DatoDeSaldoInicialInvalido, DteDeAnticipoDeUnBien, DteDeAnticipoEnReciboDePago
 */
export function anticipoDelSaldo(pedido: AnticipoDelSaldoPedido, clase: ClaseDeRecibo): DatosDeAnticipo | null {
  const { anticipoDe: naturaleza } = pedido;
  if (!naturaleza || naturaleza === 'ninguno') {
    exigirSinDatosDelServicio(pedido);
    return null;
  }
  if (naturaleza === 'servicio') exigirDatosDelServicio(pedido);
  else if (pedido.fechaPactadaDePrestacion) exigirSinDatosDelServicio(pedido);
  const anticipo = revisarAnticipo(
    {
      naturaleza,
      fechaPactadaDePrestacion: pedido.fechaPactadaDePrestacion ?? undefined,
      autorizacionFel: escrito(pedido.autorizacionDelAnticipo),
      serie: escrito(pedido.serieDelAnticipo),
      numero: escrito(pedido.numeroDelAnticipo),
    },
    { esUnAnticipo: true, tratamiento: 'aviso' },
  );
  exigirDteEnReciboDeCobro(anticipo, clase);
  return anticipo;
}
