import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import { creaMovimiento, type MedioDeDevolucion } from '../../../dominio/medios-de-devolucion.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';
import type { DevolucionRevisada, PeticionDeDevolucion } from './revision-de-devolucion.js';

const NOMBRES: Record<MedioDeDevolucion, string> = {
  efectivo: 'efectivo',
  cheque: 'cheque',
  transferencia: 'transferencia',
  tarjeta: 'tarjeta',
  nota_de_debito: 'nota de débito',
};

/** Quien autoriza tiene que saber que ese dinero no corrige la factura. */
const AVISO_DE_FUERA_DE_PLAZO = 'Este dinero viene de una devolución fuera de plazo: la factura y el IVA no cambian.';

const legible = (fecha: string): string => fecha.split('-').reverse().join('/');

interface Datos {
  pedido: PeticionDeDevolucion;
  revisada: DevolucionRevisada;
}

/** La cuenta o chequera de la que sale, si sale por Bancos. */
async function cuentaDe({ banco }: DependenciasDeDevolver, operador: Operador, { pedido, revisada }: Datos) {
  if (!creaMovimiento(revisada.medio, revisada.bancosActivo)) return '';
  const { cuentas, chequeras } = await banco.medios(operador, revisada.fecha);
  const esCheque = revisada.medio === 'cheque';
  const lista = esCheque ? chequeras : cuentas;
  const elegida = lista.find(({ id }) => id === (esCheque ? pedido.chequeraId : pedido.cuentaBancariaId));
  return elegida ? ` de ${elegida.nombre}` : '';
}

/** De qué recibos y notas sale, con su fecha y quién recibió ese dinero. */
async function origenesDe({ recibos, documentos }: DependenciasDeDevolver, { revisada }: Datos): Promise<string> {
  const textos: string[] = [];
  for (const { cobroId, abonoId } of revisada.origenes) {
    if (cobroId) {
      const fila = await recibos.buscar(cobroId);
      const quien = fila?.registradoPor ? `, cobrado por ${fila.registradoPor}` : '';
      textos.push(`recibo ${fila?.cobro.numeroImpreso ?? 's/n'} del ${legible(fila!.cobro.fecha)}${quien}`);
    } else {
      const nota = await documentos.buscarPorId(abonoId!, false);
      textos.push(`${etiquetaDe(nota!)} del ${legible(nota!.fechaEmision)}`);
    }
  }
  return textos.join('; ');
}

/** Lo que lee quien va a autorizar (punto 15): tiene que ser lo que se paga. */
export async function resumenDeLaDevolucion(
  dependencias: DependenciasDeDevolver,
  operador: Operador,
  datos: Datos,
): Promise<string> {
  const { pedido, revisada } = datos;
  const total = revisada.origenes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  const conMovimiento = creaMovimiento(revisada.medio, revisada.bancosActivo);
  const aNombre = conMovimiento ? ` a nombre de ${pedido.beneficiario ?? revisada.clienteNombre}` : '';
  const cuenta = await cuentaDe(dependencias, operador, datos);
  return (
    `Se van a devolver Q${deCentavos(total)} con ${NOMBRES[revisada.medio]}${cuenta}${aNombre}, con fecha ` +
    `${legible(revisada.fecha)}. Cliente: ${revisada.clienteNombre}. Recibe: ${revisada.recibidoPor}. ` +
    `Sale de: ${await origenesDe(dependencias, datos)}. Motivo: ${revisada.motivo}.` +
    (revisada.fueraDePlazo ? ` ${AVISO_DE_FUERA_DE_PLAZO}` : '')
  );
}
