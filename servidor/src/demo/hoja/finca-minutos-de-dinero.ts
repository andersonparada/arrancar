/** Los últimos minutos de la finca: cosechar, vender de contado y dónde está el dinero. Puro. */
import { DUENA_DE_LA_FINCA, OFICINA_DE_LA_FINCA } from '../finca/datos.js';
import type { PlanDeLaFinca } from '../finca/plan.js';
import type { Dinero } from './finca-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { ELEGIR_MOTIVO } from './motivo.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';

function pasosDeLaCosecha(cajas: number, dia: string): string[] {
  return [
    `Abra el ${menu('cosechas')} y toque «Registrar cosecha».`,
    `«Ciclo»: P-1. «Fecha»: ${fechaCorta(dia)}. «Bodega en la que entra»: Bodega de la finca.`,
    `En «Productos cosechados»: Papaya (caja); «Cómo se midió»: «Conteo»; «Cantidad»: ${cajas}. Toque «Guardar cosecha». Si avisa que P-1 no tiene producción esperada, es lo esperado.`,
  ];
}

function pasosDeLaVenta(cajas: number): string[] {
  return [
    `Abra el ${menu('mostrador')}. «Caja»: Venta directa. «Forma de venta»: Venta de finca.`,
    `Toque Papaya (caja), ponga ${cajas} y toque «Cobrar».`,
    `${ELEGIR_MOTIVO}`,
    'Toque «Elegir cliente», escriba Acopio (pide tres letras) y elija Acopio Barranco (ejemplo). En «Medio de pago» deje efectivo y toque «Cobrar».',
  ];
}

function minutoDeLaVenta({ ventaEnVivo: { cajas, monto }, porCobrar }: Dinero, { dia }: PlanDeLaFinca): Minuto {
  return {
    ...{ minutos: '14–17', usuario: OFICINA_DE_LA_FINCA, titulo: 'Cosechar y vender a un coyote' },
    pasos: [...pasosDeLaCosecha(cajas, dia), ...pasosDeLaVenta(cajas), `Abra el ${menu('porCobrar')}.`],
    cifras: [`${cajas} cajas: ${quetzales(monto)}`, `Saldo por cobrar ${quetzales(porCobrar)} (era de contado)`],
  };
}

function minutoDelDinero(dinero: Dinero, { inicio, dia }: PlanDeLaFinca): Minuto {
  const despues = dinero.guardado + dinero.ventaEnVivo.monto;
  return {
    ...{ minutos: '17–18', usuario: DUENA_DE_LA_FINCA, titulo: 'Dónde está el dinero' },
    pasos: [
      `Abra el ${menu('reportesDeVentas')}, tarjeta «Cobrado sin caja ni banco».`,
      `«Desde»: ${fechaCorta(inicio)}. «Hasta»: ${fechaCorta(dia)}. Toque «Ver reporte» y lea el recuadro «Valores por depositar», encima de las secciones (en la sección «Dinero guardado» la misma cifra se llama «Saldo al final»).`,
      `Para el banco: ${menu('saldosPorCuenta')}. Para lo que se debe: ${menu('saldosPorProveedor')}.`,
    ],
    cifras: [
      `Dinero guardado ${quetzales(dinero.guardado)}; después de la venta en vivo, ${quetzales(despues)}`,
      `Banco al ${fechaCorta(dia)}: ${quetzales(dinero.banco)} (la venta en vivo no lo mueve)`,
      `«Saldo acreedor (se debe)» ${quetzales(dinero.porPagar)}`,
    ],
  };
}

export const minutosDeVentaYDinero = (dinero: Dinero, plan: PlanDeLaFinca): Minuto[] => [
  minutoDeLaVenta(dinero, plan),
  minutoDelDinero(dinero, plan),
];
