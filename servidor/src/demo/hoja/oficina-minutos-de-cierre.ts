/** Del minuto 12 al final: las partidas, las cuadraturas, los estados, el cierre y las otras dos empresas. Puro. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { RECIBIDOS } from '../oficina/bandeja.js';
import { CONTADORA, EMPRESA_B, EMPRESA_C } from '../oficina/datos.js';
import { fechaCorta, nombreDelMes, quetzales } from './formato.js';
import { conLetra, usarEmpresa, type CifrasDeLaOficina } from './oficina-minutos.js';
import type { VentasDeA } from './oficina-ventas.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';

const de = (minutos: string, titulo: string) => ({ minutos, usuario: CONTADORA, titulo });

const partidaEnTexto = ({ cliente, lineas }: VentasDeA['mayor']): string =>
  `La de ${cliente}: ${lineas.map(({ cuenta, lado, monto }) => `${cuenta} ${quetzales(monto)} al ${lado}`).join(', ')}`;

function cifrasDeLasVentas({ automaticas, mayor, aMano, clientes, saldo }: VentasDeA): string[] {
  const porCliente = clientes.map(({ nombre, debe }) => `${nombre} ${quetzales(debe)}`).join(' y ');
  return [
    `Buscando Venta con factura salen ${automaticas}. ${partidaEnTexto(mayor)}`,
    `Con lo segundo salen las que escribe el contador: ${aMano.join('; ')}`,
    `Auxiliar de Clientes: ${porCliente}; total ${quetzales(saldo)}`,
  ];
}

function minutoDeLasPartidas({ mes, corte, ventas }: CifrasDeLaOficina): Minuto {
  const rango = `«Desde» ${fechaCorta(`${mes}-01`)} y «Hasta» ${fechaCorta(corte)}`;
  return {
    ...de('12–14', 'Las ventas se contabilizan solas; el contador liquida los impuestos'),
    pasos: [
      `Abra el ${menu('partidas')}: ponga ${rango}, y en «Buscar por glosa» escriba Venta con factura.`,
      `Abra la de ${ventas.mayor.cliente}.`,
      `Vuelva y en «Buscar por glosa» escriba estas dos palabras, con el «de» incluido: de ${mes}`,
      `Abra el ${menu('auxiliarPorTercero')}: en «Cuenta» elija Clientes, ${rango}, y toque «Ver reporte».`,
    ],
    cifras: cifrasDeLasVentas(ventas),
    decir:
      'Cada factura del libro ya trae su partida, igual que las compras, la planilla y el banco. A usted le quedan dos al mes: la liquidación del IVA y el ISR, porque ahí decide el contador.',
  };
}

function cifrasDeLasCuadraturas({ revision: { diferencias, comparadas } }: CifrasDeLaOficina): string[] {
  return [
    diferencias === 0 ? 'Diferencia cero' : `${diferencias} diferencias`,
    ...comparadas.map(
      ({ cuenta, auxiliares, mayor }) =>
        `${cuenta}: Auxiliares ${quetzales(aCentavos(auxiliares))}, Mayor ${quetzales(aCentavos(mayor))}`,
    ),
  ];
}

function minutoDeLaRevision(cifras: CifrasDeLaOficina): Minuto {
  const { corte, mes } = cifras;
  return {
    ...de('14–16', `Que todo cuadre antes de cerrar ${nombreDelMes(mes)}`),
    pasos: [
      `Abra el ${menu('cuadraturas')}: en «Corte» ponga ${fechaCorta(corte)} (abre con hoy) y toque «Ver reporte».`,
      `Abra el ${menu('cierreDeMes')} y toque «Revisar y cerrar» para ver la revisión; todavía no cierre.`,
    ],
    cifras: cifrasDeLasCuadraturas(cifras),
  };
}

function cifrasDelBalance({ a, corte }: CifrasDeLaOficina): string[] {
  const { total, iva } = RECIBIDOS.find(({ proveedor }) => proveedor === 'arrendante')!;
  return [
    `Al ${fechaCorta(corte)}: resultado ${quetzales(a.resultado)}, patrimonio ${quetzales(a.patrimonio)}; el documento registrado en vivo no los cambia`,
    `Con la fecha de hoy: patrimonio ${quetzales(a.patrimonioHoy)} antes de registrarlo y ${quetzales(a.patrimonioHoy - (total - iva))} después`,
  ];
}

/** La revisión de diciembre aconseja no cerrarlo todavía: quien presenta lo dice antes de que se lo pregunten. */
const AVISO_DE_FIN_DE_ANIO =
  'La revisión de diciembre avisa: Cierre de fin de año, deje abierto el período hasta el corte de proveedores (enero o febrero), porque una factura de diciembre que llega con diciembre cerrado se registra en enero. Diga: aquí lo cierro para enseñar el cierre; en su oficina se cierra cuando ya llegaron las facturas, y el último mes cerrado se puede reabrir con un motivo mientras no se haya impreso en definitivo.';

function minutosDeEstadosYCierre(cifras: CifrasDeLaOficina): Minuto[] {
  const { inicio, corte, mes } = cifras;
  return [
    {
      ...de('16–18', 'Los estados y los libros'),
      pasos: [
        `Abra el ${menu('balanceGeneral')}: en «Fecha de corte» ponga ${fechaCorta(corte)} (abre con hoy).`,
        `Abra el ${menu('estadoDeResultados')}: «Desde» ${fechaCorta(inicio)}, «Hasta» ${fechaCorta(corte)}.`,
        `Abra el ${menu('impresionDeLibros')}.`,
      ],
      cifras: cifrasDelBalance(cifras),
    },
    {
      ...de('18–19', `Cerrar ${nombreDelMes(mes)} (el mes, no el ejercicio)`),
      pasos: [
        `Abra el ${menu('cierreDeMes')}, toque «Revisar y cerrar» y luego «Cerrar el mes».`,
        ...(mes.endsWith('-12') ? [AVISO_DE_FIN_DE_ANIO] : []),
      ],
    },
  ];
}

/** Cada cifra de B y C con su fecha: las pantallas abren con la de hoy o con el año en curso. */
function deByC({ b, bancoDeC, inicioDeB, corte, dia }: CifrasDeLaOficina): string[] {
  const [hoy, hasta] = [fechaCorta(dia), fechaCorta(corte)];
  return [
    `${conLetra(EMPRESA_B)}: banco al ${hoy} ${quetzales(b.banco)}`,
    `Su resultado del ${fechaCorta(inicioDeB)} al ${hasta}: ${quetzales(b.resultado)}; patrimonio al ${hasta}: ${quetzales(b.patrimonio)}; con la fecha de hoy, ${quetzales(b.patrimonioHoy)}`,
    `${conLetra(EMPRESA_C)}: banco al ${hoy} ${quetzales(bancoDeC)}, solo libros`,
  ];
}

function minutoDeByC(cifras: CifrasDeLaOficina): Minuto {
  const { inicioDeB, corte } = cifras;
  return {
    ...de('19–20', 'Las otras dos empresas'),
    pasos: [
      `${usarEmpresa(EMPRESA_B)} Abra el ${menu('saldosPorCuenta')}.`,
      `Abra el ${menu('estadoDeResultados')}: «Desde» ${fechaCorta(inicioDeB)}, «Hasta» ${fechaCorta(corte)}. Y el ${menu('balanceGeneral')} al ${fechaCorta(corte)}.`,
      `${usarEmpresa(EMPRESA_C)} Abra el ${menu('saldosPorCuenta')}.`,
    ],
    cifras: deByC(cifras),
  };
}

export const minutosDeCierre = (cifras: CifrasDeLaOficina): Minuto[] => [
  minutoDeLasPartidas(cifras),
  minutoDeLaRevision(cifras),
  ...minutosDeEstadosYCierre(cifras),
  minutoDeByC(cifras),
];
