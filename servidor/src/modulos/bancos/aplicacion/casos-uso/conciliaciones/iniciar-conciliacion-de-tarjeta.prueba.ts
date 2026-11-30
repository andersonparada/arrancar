import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CorteDeTarjeta } from '../../../dominio/corte-de-tarjeta.js';
import { HayUnaConciliacionAbierta } from '../../../dominio/errores.js';
import {
  CorteFueraDeOrden,
  CorteNoHaLlegado,
  CorteObligatorio,
  CuentaNoEsTarjeta,
} from '../../../dominio/errores-de-cortes.js';
import { CUENTA, casosDeUsoDeConciliaciones, operador } from './soporte-de-pruebas-de-conciliaciones.js';

let entorno: ReturnType<typeof casosDeUsoDeConciliaciones>;

const empresa = Identificador.desde<'Empresa'>(operador.empresaId);
const OTRA_CUENTA = '00000000-0000-4000-8000-0000000000b2';

/** Registra un corte de la tarjeta de la prueba y devuelve su id. */
async function corte(fechaDeCorte: string, saldoAlCorte = '0.00', cuenta = CUENTA): Promise<string> {
  const nuevo = CorteDeTarjeta.crear(empresa, cuenta, {
    ...{ fechaDeCorte, saldoAlCorte, fechaLimiteDePago: '2026-12-31' },
    ...{ pagoMinimo: null, pagoDeContado: null, observaciones: null },
  });
  await entorno.cortes.agregar(nuevo);
  return nuevo.id.valor;
}

const iniciar = (corteId?: string) => entorno.casos.iniciar.ejecutar(operador, { cuentaBancariaId: CUENTA, corteId });

beforeEach(() => {
  entorno = casosDeUsoDeConciliaciones();
  entorno.movimientos.tarjetas.set(CUENTA, null);
});

describe('IniciarConciliacion de una tarjeta de crédito', () => {
  it('es por corte: el período termina en la fecha de corte y el saldo viene del corte con el signo de los libros', async () => {
    const corteId = await corte('2026-02-14', '250.00');

    const documento = await iniciar(corteId);

    expect(documento).toMatchObject({ anio: 2026, mes: 2, hasta: '2026-02-14', saldoEstadoDeCuenta: '-250.00' });
  });

  it('exige el corte, que sea de la misma tarjeta y que ya haya llegado', async () => {
    const futuro = await corte('2026-12-14');
    const deOtra = await corte('2026-02-14', '0.00', OTRA_CUENTA);

    await expect(iniciar()).rejects.toThrow(CorteObligatorio);
    await expect(iniciar(deOtra)).rejects.toThrow(CuentaNoEsTarjeta);
    await expect(iniciar(futuro)).rejects.toThrow(CorteNoHaLlegado);
  });

  it('no salta ningún corte ni abre otra conciliación mientras la anterior no está autorizada', async () => {
    const febrero = await corte('2026-02-14');
    const marzo = await corte('2026-03-14');

    await expect(iniciar(marzo)).rejects.toThrow(CorteFueraDeOrden);
    await iniciar(febrero);
    await expect(iniciar(marzo)).rejects.toThrow(HayUnaConciliacionAbierta);
  });

  it('la lista de la tarjeta trae el corte que toca conciliar y ningún mes', async () => {
    const febrero = await corte('2026-02-14');

    const lista = await entorno.casos.listar.ejecutar(operador, CUENTA);

    expect(lista.periodoSiguiente).toBeNull();
    expect(lista.corteSiguiente?.id).toBe(febrero);
  });
});
