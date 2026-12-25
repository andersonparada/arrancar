import type { AvisoDeCosecha, VistaDeCosechas } from '../../dto/cosecha.dto.js';
import type { CosechaCosteada } from './costear-cosecha.js';

/** Qué hacer con el corte: el dato se anota antes de vender, porque después el costo ya no se corrige. */
const avisarAQuienAdministra = (dato: string): string =>
  `Avise a quien administra la siembra antes de vender esta cosecha: hay que anular el corte, anotar ${dato} y registrarlo otra vez.`;

const COSTO_SIN_REPARTIR =
  'el corte tomó el costo gastado hasta hoy sin repartirlo con lo que falta cosechar, y la ganancia saldrá baja.';

/**
 * El ingreso por lo cosechado en formación se reconoce al entrar a la bodega, antes de venderse (CU-CT, P5). No es una
 * venta: no lleva IVA ni factura.
 */
const AVISO_DE_FORMACION: AvisoDeCosecha = {
  codigo: 'ingreso_de_formacion_antes_de_venta',
  mensaje:
    'En el régimen sobre las utilidades, el ingreso por la producción en formación puede adelantar renta si hay un 31 de diciembre entre la cosecha y la venta. Confírmelo con el contador de la empresa. No es una venta: no lleva IVA ni factura.',
};

/** No lleva montos: también lo lee quien no ve costos. */
const AVISO_SIN_PRESUPUESTO: AvisoDeCosecha = {
  codigo: 'sin_presupuesto',
  mensaje: `Esta siembra no tiene presupuesto: ${COSTO_SIN_REPARTIR} ${avisarAQuienAdministra('el presupuesto')}`,
};

/** Los avisos que deja el costeo de una cosecha (el del costo sin absorber solo lo ve quien ve costos): no impiden guardarla (el cierre del ciclo corrige la diferencia). */
export function avisosDeCosteo(costeada: CosechaCosteada, vista: VistaDeCosechas): AvisoDeCosecha[] {
  const avisos: AvisoDeCosecha[] = [];
  if (costeada.subproductoImportante)
    avisos.push({
      codigo: 'subproducto_importante',
      mensaje:
        'Los subproductos pasan del umbral del valor cosechado del ciclo: si ya no son de poca importancia, cambie su papel a coproducto en el cultivo.',
    });
  if (costeada.subproductoSinSaldo)
    avisos.push({
      codigo: 'subproducto_sin_saldo',
      mensaje: 'El saldo del ciclo no alcanzó: el subproducto entró a un valor menor que su valor neto de venta.',
    });
  if (costeada.costoSinAbsorber && vista.verCostos)
    avisos.push({
      codigo: 'costo_sin_absorber',
      mensaje: 'El costo del ciclo supera el valor de lo cosechado: posible pérdida.',
    });
  if (costeada.valuacion === 'valor_de_referencia') avisos.push(AVISO_DE_FORMACION);
  return [...avisos, ...avisosDeLoQueFalta(costeada)];
}

/** Lo que falta para repartir el costo. Si faltan la producción esperada y el presupuesto, un solo aviso nombra ambos. */
function avisosDeLoQueFalta(costeada: CosechaCosteada): AvisoDeCosecha[] {
  const [primero, ...resto] = avisosDeProduccionEsperada(costeada);
  if (!costeada.sinPresupuesto) return primero ? [primero, ...resto] : [];
  if (!primero) return [AVISO_SIN_PRESUPUESTO];
  return [conElPresupuesto(primero.codigo), ...resto];
}

function conElPresupuesto(codigo: AvisoDeCosecha['codigo']): AvisoDeCosecha {
  const deQue = codigo === 'coproducto_sin_produccion_esperada' ? ' de un coproducto' : '';
  return {
    codigo,
    mensaje: `El ciclo no tiene presupuesto ni la producción esperada${deQue}: ${COSTO_SIN_REPARTIR} ${avisarAQuienAdministra('la producción esperada y el presupuesto')}`,
  };
}

function avisosDeProduccionEsperada(costeada: CosechaCosteada): AvisoDeCosecha[] {
  const avisos: AvisoDeCosecha[] = [];
  const cierre = avisarAQuienAdministra('la producción esperada');
  if (costeada.sinProduccionEsperada)
    avisos.push({
      codigo: 'sin_produccion_esperada',
      mensaje: `El ciclo no tiene producción esperada: el costo salió del acumulado a la fecha. ${cierre}`,
    });
  if (costeada.coproductoSinProduccionEsperada)
    avisos.push({
      codigo: 'coproducto_sin_produccion_esperada',
      mensaje: `El ciclo no tiene la producción esperada de un coproducto: el costo salió del acumulado a la fecha. ${cierre}`,
    });
  return avisos;
}
