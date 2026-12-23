import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { montoLegible } from '../../core/compartido/dominio/monto-legible.js';
import { diaAnterior } from './saldo-inicial-del-ciclo.js';
import { enDiaMesAnio, sumarDias } from './subproducto-tras-cierre.js';

/** Algo que decir del saldo inicial que se cargó, sin impedirlo. */
export interface AvisoDeSaldoInicial {
  codigo: string;
  mensaje: string;
}

export interface DatosDeLosAvisos {
  compras: ReadonlyArray<{ destino: 'ciclo' | 'bolsa'; monto: string }>;
  fechaDeInicio: string;
  fechaDeCorte: string;
  cosechasSinCosto: number;
}

const total = (compras: DatosDeLosAvisos['compras']): string =>
  montoLegible(deCentavos(compras.reduce((suma, { monto }) => suma + aCentavos(monto), 0)));

function avisoDeComprasEnElCiclo(datos: DatosDeLosAvisos): AvisoDeSaldoInicial[] {
  const compras = datos.compras.filter(({ destino }) => destino === 'ciclo');
  if (compras.length === 0) return [];
  const una = compras.length === 1;
  const cargadas = una ? '1 compra' : `${compras.length} compras`;
  const mensaje = `Este ciclo ya tiene ${cargadas} de antes del ${enDiaMesAnio(datos.fechaDeInicio)} cargada${una ? '' : 's'} aparte, por ${total(compras)}. No ${una ? 'la' : 'las'} sume también en el saldo inicial.`;
  return [{ codigo: 'compras_anteriores_en_ciclo_con_saldo', mensaje }];
}

function avisoDeComprasEnLaBolsa(datos: DatosDeLosAvisos): AvisoDeSaldoInicial[] {
  const compras = datos.compras.filter(({ destino }) => destino === 'bolsa');
  if (compras.length === 0) return [];
  const una = compras.length === 1;
  const entraron = una ? 'entró 1 compra' : `entraron ${compras.length} compras`;
  const mensaje = `A la bolsa común de la localidad ${entraron} de antes del ${enDiaMesAnio(datos.fechaDeInicio)}, por ${total(compras)}. No ${una ? 'la' : 'las'} sume también en el saldo inicial.`;
  return [{ codigo: 'compras_anteriores_en_bolsa_comun', mensaje }];
}

/** El aviso de un corte que no es el día anterior al inicio (también lo usan la revisión del cierre y el Excel). */
export function textoDeCorteDistinto(fechaDeCorte: string, fechaDeInicio: string): string {
  const ultimo = diaAnterior(fechaDeInicio);
  const primero = sumarDias(fechaDeCorte, 1);
  const dias =
    primero === ultimo ? `el ${enDiaMesAnio(ultimo)}` : `del ${enDiaMesAnio(primero)} al ${enDiaMesAnio(ultimo)}`;
  return `El saldo inicial es al ${enDiaMesAnio(fechaDeCorte)} y la empresa empieza el ${enDiaMesAnio(fechaDeInicio)}. Si ${dias} el ciclo tuvo gastos, cosechas o pérdidas, corrija el saldo; no sume las compras que ya cargó aparte. Si el ciclo ya no lo permite, pida el ajuste a su contador.`;
}

function avisoDeCosechasSinCosto(cantidad: number): AvisoDeSaldoInicial[] {
  if (cantidad === 0) return [];
  const comoCorregir =
    cantidad === 1
      ? '1 cosecha que entró a la bodega en Q0.00. Para que lleve su parte del costo, anúlela y regístrela otra vez'
      : `${cantidad} cosechas que entraron a la bodega en Q0.00. Para que lleven su parte del costo, anúlelas y regístrelas otra vez`;
  const mensaje = `Este ciclo ya tiene ${comoCorregir}; si no, la diferencia se reparte al cerrar el ciclo.`;
  return [{ codigo: 'cosechas_sin_costo', mensaje }];
}

/** Los avisos de cargar o corregir un saldo inicial, en el orden en que se muestran. */
export function avisosDeSaldoInicial(datos: DatosDeLosAvisos): AvisoDeSaldoInicial[] {
  const { fechaDeCorte, fechaDeInicio } = datos;
  const corte =
    fechaDeCorte === diaAnterior(fechaDeInicio)
      ? []
      : [{ codigo: 'corte_distinto_del_dia_anterior', mensaje: textoDeCorteDistinto(fechaDeCorte, fechaDeInicio) }];
  return [
    ...avisoDeComprasEnElCiclo(datos),
    ...avisoDeComprasEnLaBolsa(datos),
    ...corte,
    ...avisoDeCosechasSinCosto(datos.cosechasSinCosto),
  ];
}
