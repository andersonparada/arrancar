/** Devolver de una venta que facturó el certificador: qué se muestra y qué se dice según el camino. Sin Vue. */
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosParaDevolver, DevolucionDeVenta } from '../../servicios/devoluciones-de-venta.api';
import type { FacturaElectronica } from '../../servicios/factura-electronica.api';

/** `esperando` y `anular` no tienen formulario: no hay nada que escribir todavía. */
export type PasoDeLaDevolucion = 'esperando' | 'anular' | 'formulario';

export function pasoDeLaDevolucion({ certificador }: DatosParaDevolver): PasoDeLaDevolucion {
  if (certificador?.esperando) return 'esperando';
  return certificador?.camino === 'anular_y_facturar' ? 'anular' : 'formulario';
}

type Pedida = NonNullable<NonNullable<DatosParaDevolver['certificador']>['porCompletar']>['lineas'][number];

/** Lo que dice la nota ya emitida, escrito como si lo hubiera escrito la persona. */
export function escritoDeLaNota({ certificador }: DatosParaDevolver) {
  const lineas: Pedida[] = certificador?.porCompletar?.lineas ?? [];
  const lotes = lineas.flatMap((linea) => linea.lotes ?? []);
  return {
    cantidades: Object.fromEntries(lineas.map((l) => [l.lineaId, l.cantidad])),
    lotes: Object.fromEntries(lotes.map((l) => [l.movimientoDeSalidaId, l.cantidad])),
    destinos: Object.fromEntries(
      lineas.flatMap((l) => (l.destinoDeReceta ? [[l.lineaId, l.destinoDeReceta] as const] : [])),
    ),
  };
}

/** Fuera de plazo el dinero solo sale con el permiso especial; con nota o sin certificador no cambia nada. */
export const puedeSalirDinero = ({ certificador }: DatosParaDevolver): boolean =>
  certificador?.camino !== 'extemporanea' || certificador.puedeEntregarDinero;

/** El saldo a favor de una venta sin cliente necesita la ficha de quien devuelve. */
export const pideClienteDelSaldo = ({ certificador }: DatosParaDevolver, aFavor: number): boolean =>
  !!certificador?.sinCliente && aFavor > 0;

const SIN_IDENTIFICACION = 'Esta ficha no tiene NIT ni DPI. Anótelo para saber a quién se le debe este saldo.';

/** Lo que hay que saber del saldo que va a quedar, antes de registrar. */
export function avisosDelSaldo(
  { certificador }: DatosParaDevolver,
  { aFavor, marcado }: { aFavor: number; marcado: number },
  cliente: { sinIdentificacion?: boolean } | null,
): string[] {
  const falta = cliente ? cliente.sinIdentificacion : certificador?.fichaSinIdentificacion;
  return [
    ...(marcado > 0
      ? [
          `${formatearMonto(centavosATexto(marcado))} se pagaron con saldo de una devolución fuera de plazo: ` +
            'vuelven como saldo a favor. Para sacarlos en dinero se pide desde «Devolver saldo», con permiso y otra persona.',
        ]
      : []),
    ...(certificador && aFavor > 0 && falta ? [SIN_IDENTIFICACION] : []),
  ];
}

const nombreDeLaNota = (tipo: 'NCRE' | 'NABN') => (tipo === 'NABN' ? 'nota de abono' : 'nota de crédito');

/** Lo que conviene saber antes de escribir. */
export function avisosDelCamino({ certificador }: DatosParaDevolver): string[] {
  if (!certificador) return [];
  const nota = nombreDeLaNota(certificador.tipoDeNota);
  if (certificador.porCompletar) {
    const porQue = certificador.porCompletar.porQueFalta?.replace(/\.?$/, '.') ?? '';
    return [
      `La ${nota} ya está emitida, pero falta terminar la devolución. ${porQue}`.trim(),
      'Vuelve exactamente lo que dice la nota. Otra persona debe autorizarlo.',
    ];
  }
  if (certificador.camino === 'nota_del_certificador') {
    return [
      `El sistema pide la ${nota} al certificador; no hay que escribirla.`,
      'Nada se mueve (ni mercadería ni dinero) hasta que la SAT la certifique.',
      ...certificador.avisos,
    ];
  }
  return [
    'La factura ya no se puede anular ni rebajar. Queda por regularizar: el IVA de la factura no baja.',
    certificador.puedeEntregarDinero
      ? 'Vuelve la mercadería y el dinero se entrega (con autorización) o queda a favor.'
      : 'Vuelve la mercadería y el valor queda a favor; para entregar dinero hace falta un permiso especial.',
  ];
}

/** Antes del resumen de lo que se va a hacer, al confirmar. */
export function prologoDeLaConfirmacion({ certificador }: DatosParaDevolver): string {
  if (!certificador || certificador.porCompletar) return '';
  if (certificador.camino !== 'nota_del_certificador') return 'La factura no cambia: queda por regularizar. ';
  const avisos = certificador.avisos.map((aviso) => `${aviso} `).join('');
  return `${avisos}Se pedirá la ${nombreDeLaNota(certificador.tipoDeNota)} y nada cambia hasta que la SAT la certifique. Después: `;
}

export function textoDelBotonDeDevolver({ certificador }: DatosParaDevolver): string {
  if (certificador?.porCompletar) return 'Terminar la devolución';
  if (certificador?.camino !== 'nota_del_certificador') return 'Devolver';
  return `Pedir la ${nombreDeLaNota(certificador.tipoDeNota)}`;
}

export const seEsperaLaNota = ({ devolucion }: FacturaElectronica): boolean => devolucion?.estado === 'en_tramite';

const conPunto = (texto: string | null) => (texto ? ` ${texto.replace(/\.?$/, '.')}` : '');

/** En qué va la nota pedida, para la ficha de la venta; nulo si no hay nada que decir. */
export function estadoDeLaNota({ devolucion }: FacturaElectronica): string | null {
  if (!devolucion) return null;
  const { estado, porQueFalta, atasco } = devolucion;
  if (estado === 'por_completar') {
    return `La nota de crédito ya está emitida, pero falta terminar la devolución.${conPunto(porQueFalta)}`;
  }
  if (estado === 'rechazado') {
    const cierre = devolucion.descartada ? ' No se va a repetir.' : '';
    return `La nota de crédito que se pidió no se emitió y la venta sigue igual.${conPunto(porQueFalta)}${cierre}`;
  }
  return atasco?.explicacion ?? 'La nota de crédito se pidió. Nada se mueve hasta que la SAT la certifique.';
}

/** Lo que hay que saber de una devolución ya hecha con certificador. */
export function notasDeLaDevolucion({ porRegularizar, notaDelCertificador }: DevolucionDeVenta): string[] {
  return [
    ...(porRegularizar ? ['Por regularizar: la factura no se anuló ni se rebajó, así que su IVA no bajó.'] : []),
    ...(notaDelCertificador
      ? ['Su nota de crédito la emitió el certificador y existe en la SAT: no se puede anular.']
      : []),
  ];
}
