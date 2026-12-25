/** Los minutos del guion de la oficina contable, con cada empresa por su nombre y cada cifra con su fecha. Puro. */
import { RECIBIDOS } from '../oficina/bandeja.js';
import { CONTADORA, EMPRESA_A, EMPRESA_B, EMPRESA_C, RETENCION_DEL_ALQUILER } from '../oficina/datos.js';
import { nombreDelMes, quetzales } from './formato.js';
import type * as leer from './oficina-cifras.js';
import type { VentasDeA } from './oficina-ventas.js';
import { minutosDeCierre } from './oficina-minutos-de-cierre.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';

/** `Mantenimientos Jocotal, S.A. (A)`: el selector las ordena por nombre, no por letra. */
export const conLetra = ({ nombre, clave }: { nombre: string; clave: string }): string =>
  `${nombre.replace(' (ejemplo)', '')} (${clave})`;

export interface CifrasDeLaOficina {
  mes: string;
  /** La fecha de inicio de la empresa A. */
  inicio: string;
  /** El último día del último mes cargado. */
  corte: string;
  impuestos: leer.ImpuestosDelMes;
  revision: leer.RevisionDeA;
  ventas: VentasDeA;
  a: leer.CierreDeEmpresa;
  b: leer.CierreDeEmpresa;
  /** La fecha de inicio de la empresa B. */
  inicioDeB: string;
  /** El día de la demo: el de los saldos de banco. */
  dia: string;
  bancoDeC: number;
}

export const usarEmpresa = (empresa: { nombre: string; clave: string }): string =>
  `Arriba, en «Empresa activa», elija ${conLetra(empresa)}.`;

const enElPeriodo = (mes: string): string => `en «Período» elija ${nombreDelMes(mes)}`;

function minutoDeLosClientes(): Minuto {
  return {
    ...{ minutos: '0–2', usuario: CONTADORA, titulo: 'Sus clientes y quién entra a cada uno' },
    pasos: [usarEmpresa(EMPRESA_A), `Abra el ${menu('usuarios')}: cada tarjeta dice a qué empresas entra esa persona.`],
    cifras: [`Tres clientes: ${[EMPRESA_A, EMPRESA_B, EMPRESA_C].map(conLetra).join(', ')}`],
  };
}

/** Lo que suma el documento que se registra en vivo: el alquiler, con su IVA y su retención. */
function documentoDelArrendante(nombre: string): string {
  const { total, iva } = RECIBIDOS.find(({ proveedor }) => proveedor === 'arrendante')!;
  return `El del arrendante: ${quetzales(total)}; IVA ${quetzales(iva)}; retención ${quetzales(RETENCION_DEL_ALQUILER)}; por pagar ${quetzales(total - RETENCION_DEL_ALQUILER)} (${nombre})`;
}

function minutoDeLaBandeja({ revision: { dteSinRegistrar, arrendante } }: CifrasDeLaOficina): Minuto {
  return {
    ...{ minutos: '2–5', usuario: CONTADORA, titulo: 'Un documento que ya trajo la SAT' },
    pasos: [
      `Abra el ${menu('dte')}. En la tarjeta de ${arrendante} toque «Abrir en el formulario».`,
      'Revise que «Destino» diga Cuentas por pagar y toque «Registrar».',
      'En la ficha del documento registrado toque «Ver partida».',
    ],
    cifras: [`${dteSinRegistrar} documentos sin registrar`, documentoDelArrendante(arrendante)],
  };
}

function minutosDeImpuestos({ mes, impuestos }: CifrasDeLaOficina): Minuto[] {
  return [
    {
      ...{ minutos: '5–8', usuario: CONTADORA, titulo: `Los libros de ${nombreDelMes(mes)}` },
      pasos: [
        `Abra el ${menu('libroDeCompras')}: ${enElPeriodo(mes)}.`,
        `Abra el ${menu('libroDeVentas')}: ${enElPeriodo(mes)}.`,
        `Abra el ${menu('sat2237')}: ${enElPeriodo(mes)}.`,
      ],
      cifras: [
        `IVA por pagar ${quetzales(impuestos.iva)} (el débito de ventas menos el crédito de compras)`,
        'En el SAT-2237 esa cifra se llama «Impuesto por pagar» y está al final de la página',
      ],
    },
    {
      ...{ minutos: '8–10', usuario: CONTADORA, titulo: 'Retenciones e ISR' },
      pasos: [
        `Abra el ${menu('retenciones')}: en «Mes» elija ${nombreDelMes(mes)}.`,
        `Abra el ${menu('isrMensual')}: ${enElPeriodo(mes)}.`,
      ],
      cifras: [`Retención ${quetzales(impuestos.retenciones)}`, `ISR ${quetzales(impuestos.isr)}`],
    },
  ];
}

/** El reporte abre en la más reciente, que puede ser la complementaria del aguinaldo: se elige. */
function minutoDeLaPlanilla({ mes, revision: { numeroDePlanilla, planilla } }: CifrasDeLaOficina): Minuto {
  return {
    ...{ minutos: '10–12', usuario: CONTADORA, titulo: 'La planilla y su partida' },
    pasos: [
      `Abra el ${menu('planillas')} y toque la ${numeroDePlanilla}, ordinaria de ${nombreDelMes(mes)}.`,
      'Toque la pestaña «Recibos» y, en la misma ficha, «Ver partida».',
      `Abra el ${menu('planillaDelPeriodo')}: en «Planilla» elija la ${numeroDePlanilla}.`,
    ],
    cifras: [
      `En el reporte elija la ordinaria ${numeroDePlanilla}, no la complementaria`,
      `Líquido ${quetzales(planilla)}`,
      'En el reporte esa cifra se llama Neto a pagar',
    ],
  };
}

export const minutosDeLaOficina = (cifras: CifrasDeLaOficina): Minuto[] => [
  minutoDeLosClientes(),
  minutoDeLaBandeja(cifras),
  ...minutosDeImpuestos(cifras),
  minutoDeLaPlanilla(cifras),
  ...minutosDeCierre(cifras),
];
