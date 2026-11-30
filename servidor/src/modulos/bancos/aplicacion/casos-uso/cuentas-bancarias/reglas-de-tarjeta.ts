import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { CuentaBancaria } from '../../../dominio/cuenta-bancaria.js';
import { TIPO_TARJETA, type TipoDeCuenta } from '../../../dominio/datos-de-tarjeta.js';
import { TarjetaInvalida, TarjetaSinCheques, TipoDeCuentaConMovimientos } from '../../../dominio/errores-de-tarjeta.js';
import type { ConsultasCuentasBancarias } from '../../puertos/consultas-cuentas-bancarias.js';
import type { RepositorioCuentasBancarias } from '../../puertos/repositorio-cuentas-bancarias.js';

interface Puertos {
  repositorio: RepositorioCuentasBancarias;
  consultas: ConsultasCuentasBancarias;
}

/**
 * Pasar una cuenta a tarjeta de crédito, o sacarla de ahí, cambia el sentido del saldo de toda su historia: solo se
 * permite sin movimientos; y una tarjeta no tiene chequeras.
 * @throws TipoDeCuentaConMovimientos o TarjetaSinCheques.
 */
export async function exigirCambioDeTipoPermitido(
  { consultas }: Pick<Puertos, 'consultas'>,
  cambio: { cuentaBancariaId: string; antes: TipoDeCuenta; despues: TipoDeCuenta },
): Promise<void> {
  const eraTarjeta = cambio.antes === TIPO_TARJETA;
  const seraTarjeta = cambio.despues === TIPO_TARJETA;
  if (eraTarjeta === seraTarjeta) return;
  const uso = await consultas.usoDe(cambio.cuentaBancariaId);
  if (uso.movimientos) throw new TipoDeCuentaConMovimientos();
  if (seraTarjeta && uso.chequeras) throw new TarjetaSinCheques();
}

/**
 * La tarjeta principal de una bimonetaria: otra tarjeta del mismo emisor que no sea a su vez secundaria, y la cuenta
 * no puede ser principal de otras si ella misma será secundaria. La otra moneda se revisa cuando Bancos tenga moneda
 * (Multimoneda en Bancos todavía no está).
 * @throws TarjetaInvalida o RecursoNoEncontrado.
 */
export async function exigirPrincipalValida(
  { repositorio, consultas }: Puertos,
  cuenta: CuentaBancaria,
): Promise<void> {
  const { id, bancoId, tarjetaPrincipalId } = cuenta.instantanea();
  if (!tarjetaPrincipalId) return;
  if (tarjetaPrincipalId === id.valor) throw new TarjetaInvalida('Una tarjeta no puede ser su propia principal.');
  const principal = await repositorio.buscar(Identificador.desde(tarjetaPrincipalId));
  if (!principal) throw new RecursoNoEncontrado('La tarjeta principal');
  const datos = principal.instantanea();
  if (!principal.esTarjeta || datos.bancoId !== bancoId) {
    throw new TarjetaInvalida('La tarjeta principal debe ser otra tarjeta de crédito del mismo emisor.');
  }
  if (datos.tarjetaPrincipalId) throw new TarjetaInvalida('La tarjeta principal ya es secundaria de otra.');
  if ((await consultas.usoDe(id.valor)).secundarias) {
    throw new TarjetaInvalida('Esta tarjeta ya es la principal de otra: no puede ser secundaria.');
  }
}

/**
 * Una tarjeta que es principal de otras debe seguir siendo tarjeta y del mismo emisor: si no, sus secundarias
 * quedarían apuntando a una principal inválida.
 * @throws TarjetaInvalida
 */
async function exigirSecundariasSigueValidas(
  { consultas }: Pick<Puertos, 'consultas'>,
  cambio: { cuentaBancariaId: string; antes: { tipo: TipoDeCuenta; bancoId: string }; despues: SolicitudDeTipoYBanco },
): Promise<void> {
  const { antes, despues } = cambio;
  if (antes.tipo === despues.tipo && antes.bancoId === despues.bancoId) return;
  if (!(await consultas.usoDe(cambio.cuentaBancariaId)).secundarias) return;
  if (despues.tipo !== TIPO_TARJETA || despues.bancoId !== antes.bancoId) {
    throw new TarjetaInvalida('Esta tarjeta es la principal de otras: debe seguir siendo tarjeta y del mismo emisor.');
  }
}

interface SolicitudDeTipoYBanco {
  tipo: TipoDeCuenta;
  bancoId: string;
}

/** Reúne las reglas de tipo y de emisor que se revisan al editar una cuenta. */
export async function exigirCambioDeTarjetaPermitido(
  puertos: Pick<Puertos, 'consultas'>,
  cambio: { cuentaBancariaId: string; antes: SolicitudDeTipoYBanco; despues: SolicitudDeTipoYBanco },
): Promise<void> {
  const { cuentaBancariaId, antes, despues } = cambio;
  await exigirCambioDeTipoPermitido(puertos, { cuentaBancariaId, antes: antes.tipo, despues: despues.tipo });
  await exigirSecundariasSigueValidas(puertos, cambio);
}
