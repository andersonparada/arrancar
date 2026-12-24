/** IC-15: adoptar versiones de la base, ajuste fino de la chequera, prueba por huella e impresión con huella. */
import { soporteEn } from './soporte/soporte-no-opera.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCheques } from './soporte/escenario-de-impresion-de-cheques.js';
import {
  escenarioDeVersiones,
  RUTA_DE_CHEQUERAS as CHEQUERAS,
  RUTA_DE_FORMATOS as FORMATOS,
} from './soporte/escenario-de-versiones-de-cheque.js';
import { crearCuentaSinSaldo } from './soporte/escenarios-de-apertura.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const { crearBase, publicar, limpiar } = escenarioDeVersiones(entorno);
let e: EscenarioDeCheques;
let otra: EscenarioDeCheques;

const crearFormato = async (base: string) => {
  const creado = await e.propietario.post(FORMATOS, {
    nombre: `F ${base} ${crypto.randomUUID().slice(0, 6)}`,
    base,
    ajustes: {},
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
};
const asignar = (chequeraId: string, formatoId: string | null, ajuste?: Record<string, unknown>) =>
  e.propietario.patch(`${CHEQUERAS}/${chequeraId}/formato`, {
    formatoDeChequeId: formatoId,
    plantillaDeCheque: formatoId ? null : 'cheque_suelto',
    ajuste,
  });
const huellaDe = async (chequeraId: string) =>
  (await e.propietario.get(`${CHEQUERAS}/${chequeraId}/prueba`)).cuerpo.huella as string;

beforeAll(async () => {
  await limpiar();
  e = await EscenarioDeCheques.preparar(entorno, 'icadoptar');
  otra = await EscenarioDeCheques.preparar(entorno, 'icadoptarotra');
});

afterAll(limpiar);

describe('adoptar una versión del formato de la cuenta', () => {
  it('con un ajuste de otra empresa de la cuenta que no cabe, rechaza sin decir su serie; con la otra cuenta, no encuentra', async () => {
    const base = await crearBase('adoptar');
    const formatoId = await crearFormato(base);
    const cuentaBancariaId = await crearCuentaSinSaldo(e.propietario);
    const [segunda] = await comoPropietario<{ id: string }>(
      `insert into core.empresas (cuenta_id, nombre) values ($1, 'Segunda IC15') returning id`,
      [e.cuenta.cuentaId],
    );
    await comoPropietario(
      `insert into bancos.chequeras (empresa_id, cuenta_bancaria_id, serie, desde, hasta, formato_de_cheque_id, ajuste_de_formato)
       values ($1, $2, 'SECRETA', 1, 10, $3, '{"desplazamiento":{"xMm":3}}'::jsonb)`,
      [segunda!.id, cuentaBancariaId, formatoId],
    );
    const propia = await e.crearChequera(7001, 7010, 'PR');
    expect((await asignar(propia, formatoId, { desplazamiento: { xMm: 3 } })).estado).toBe(200);
    const numero = await publicar(base, 1, 2);

    const rechazo = await e.propietario.post(`${FORMATOS}/${formatoId}/adoptar`, { version: numero });
    const ajena = await otra.propietario.post(`${FORMATOS}/${formatoId}/adoptar`, { version: numero });

    expect(rechazo.estado).toBe(422);
    expect(JSON.stringify(rechazo.cuerpo)).toContain('PR');
    expect(JSON.stringify(rechazo.cuerpo)).toContain('1 chequera de otras empresas');
    expect(JSON.stringify(rechazo.cuerpo)).not.toContain('SECRETA');
    expect(ajena.estado).toBe(404);
    expect((await e.propietario.get(`${FORMATOS}/${formatoId}`)).cuerpo.versionDeBase).toBe(1);
  });

  it('quitado el ajuste, adopta la última versión y lo audita; la ya adoptada o una vieja se rechazan', async () => {
    const base = await crearBase('adoptarbien');
    const formatoId = await crearFormato(base);
    const v2 = await publicar(base, 1, 2);

    const adoptada = await e.propietario.post(`${FORMATOS}/${formatoId}/adoptar`, { version: v2 });
    const otraVez = await e.propietario.post(`${FORMATOS}/${formatoId}/adoptar`, { version: v2 });
    const vieja = await e.propietario.post(`${FORMATOS}/${formatoId}/adoptar`, { version: 1 });

    expect(adoptada.estado, JSON.stringify(adoptada.cuerpo)).toBe(200);
    expect(adoptada.cuerpo).toMatchObject({ versionDeBase: v2, probado: false });
    expect([otraVez.estado, vieja.estado]).toEqual([422, 422]);
    expect((await auditoriaDe(formatoId)).map((a) => a.accion)).toEqual(['adoptar']);
  });
});

describe('el formato y el ajuste fino de la chequera', () => {
  it('la prueba del formato vale para la chequera sin ajuste y no para la que lo tiene; quitar el ajuste la recupera', async () => {
    const base = await crearBase('prueba');
    const formatoId = await crearFormato(base);
    const limpia = await e.crearChequera(7101, 7110, 'LI');
    const ajustada = await e.crearChequera(7111, 7120, 'AJ');
    await asignar(limpia, formatoId);
    await asignar(ajustada, formatoId, { desplazamiento: { xMm: 1 } });
    const hoja = (await e.propietario.get(`${FORMATOS}/${formatoId}/prueba`)).cuerpo;
    await e.propietario.post(`${FORMATOS}/${formatoId}/probado`, { huella: hoja.huella });

    const deLimpia = (await e.propietario.get(`${CHEQUERAS}/${limpia}/formato`)).cuerpo;
    const deAjustada = (await e.propietario.get(`${CHEQUERAS}/${ajustada}/formato`)).cuerpo;
    await asignar(ajustada, formatoId, {});
    const sinAjuste = (await e.propietario.get(`${CHEQUERAS}/${ajustada}/formato`)).cuerpo;

    expect(deLimpia.probado).toBe(true);
    expect(deAjustada).toMatchObject({ probado: false });
    expect(deAjustada.motivoSinProbar).toContain('Nunca');
    expect(deAjustada.origenes['desplazamiento.xMm']).toBe('chequera');
    expect(sinAjuste.probado).toBe(true);
  });

  it('cambiar de base vacía el ajuste y lo audita; un ajuste fuera del papel se rechaza', async () => {
    const base = await crearBase('cambio');
    const formatoId = await crearFormato(base);
    const chequera = await e.crearChequera(7201, 7210, 'CB');
    await asignar(chequera, formatoId, { desplazamiento: { xMm: 1 } });

    const fuera = await asignar(chequera, formatoId, { desplazamiento: { xMm: 20 } });
    const cambiada = await asignar(chequera, null);

    expect(fuera.estado).toBe(400);
    expect(cambiada.cuerpo).toMatchObject({ ajusteFinoVaciado: true, tieneAjusteFino: false });
    expect((await auditoriaDe(chequera)).map((a) => `${a.recurso}:${a.accion}`)).toEqual(['bancos.chequeras:quitar']);
  });
});

describe('la base directa de la chequera', () => {
  it('prueba por huella, adopta la versión nueva y la deja sin probar; la huella vieja da 409', async () => {
    const base = await crearBase('directa');
    const chequera = await e.crearChequera(7301, 7310, 'DI');
    await e.propietario.patch(`${CHEQUERAS}/${chequera}/formato`, { formatoDeChequeId: null, plantillaDeCheque: base });
    const huella = await huellaDe(chequera);
    const probada = await e.propietario.post(`${CHEQUERAS}/${chequera}/probado`, { huella });
    const v2 = await publicar(base, 1, 4);

    const adoptada = await e.propietario.post(`${CHEQUERAS}/${chequera}/adoptar`, {});
    const vieja = await e.propietario.post(`${CHEQUERAS}/${chequera}/probado`, { huella });
    const deOtra = await otra.propietario.post(`${CHEQUERAS}/${chequera}/adoptar`, {});

    expect(probada.estado, JSON.stringify(probada.cuerpo)).toBe(200);
    expect(adoptada.cuerpo).toMatchObject({ versionDePlantilla: v2 });
    expect((await e.propietario.get(`${CHEQUERAS}/${chequera}/formato`)).cuerpo.probado).toBe(false);
    expect(vieja.estado).toBe(409);
    expect(deOtra.estado).toBe(404);
    expect((await auditoriaDe(chequera)).map((a) => a.accion)).toEqual(['adoptar']);
  });

  it('soporte adopta de verdad la versión nueva: es parte de dejar lista la impresión', async () => {
    const base = await crearBase('porsoporte');
    const chequera = await e.crearChequera(7401, 7410, 'SO');
    await e.propietario.patch(`${CHEQUERAS}/${chequera}/formato`, { formatoDeChequeId: null, plantillaDeCheque: base });
    const v2 = await publicar(base, 1, 4);
    const soporte = await soporteEn(entorno, e.cuenta.empresaId);

    const adoptada = await soporte.post(`${CHEQUERAS}/${chequera}/adoptar`, {});

    expect(adoptada.estado, JSON.stringify(adoptada.cuerpo)).toBe(200);
    expect(adoptada.cuerpo).toMatchObject({ versionDePlantilla: v2 });
    expect((await auditoriaDe(chequera)).map((a) => a.accion)).toEqual(['adoptar']);
  });
});

const cuerpoDeFormato = (cambios: Record<string, unknown> = {}) => ({
  nombre: `Probado ${crypto.randomUUID().slice(0, 8)}`,
  base: 'cheque_suelto',
  ajustes: {},
  ...cambios,
});

describe('la prueba del formato de la cuenta', () => {
  it('«probado» vale por huella: lo guarda con quién lo confirmó, no se pierde al renombrar y se pierde al cambiar los ajustes', async () => {
    const formato = await crearFormato('cheque_suelto');
    const { huella } = (await e.propietario.get(`${FORMATOS}/${formato}/prueba`)).cuerpo;
    const probado = await e.propietario.post(`${FORMATOS}/${formato}/probado`, { huella });
    expect(probado.cuerpo).toMatchObject({ probado: true, probadoEn: expect.any(String) });
    const [fila] = await comoPropietario<{ probado_por: string; huella_probada: string }>(
      'select probado_por, huella_probada from bancos.formatos_de_cheque where id = $1',
      [formato],
    );
    expect(fila).toMatchObject({ huella_probada: huella });
    expect(fila!.probado_por).toBeTruthy();

    const soloNombre = await e.propietario.patch(`${FORMATOS}/${formato}`, cuerpoDeFormato({ nombre: 'Renombrado' }));
    expect(soloNombre.cuerpo).toMatchObject({ probado: true, probadoEn: expect.any(String) });

    const conAjustes = await e.propietario.patch(
      `${FORMATOS}/${formato}`,
      cuerpoDeFormato({ nombre: 'Renombrado', ajustes: { desplazamiento: { xMm: 1 } } }),
    );
    expect(conAjustes.cuerpo).toMatchObject({ probado: false, probadoEn: null });
    const deshecho = await e.propietario.patch(`${FORMATOS}/${formato}`, cuerpoDeFormato({ nombre: 'Renombrado' }));
    expect(deshecho.cuerpo.probado).toBe(true);
  });

  it('una huella que ya no es la del formato responde 409 PruebaDesactualizada; sin huella o mal escrita, 400', async () => {
    const formato = await crearFormato('cheque_suelto');
    const { huella } = (await e.propietario.get(`${FORMATOS}/${formato}/prueba`)).cuerpo;
    await e.propietario.patch(`${FORMATOS}/${formato}`, cuerpoDeFormato({ ajustes: { desplazamiento: { xMm: 1 } } }));

    const vieja = await e.propietario.post(`${FORMATOS}/${formato}/probado`, { huella });
    const sinHuella = await e.propietario.post(`${FORMATOS}/${formato}/probado`, {});
    const malEscrita = await e.propietario.post(`${FORMATOS}/${formato}/probado`, { huella: 'abc' });

    expect(vieja.estado).toBe(409);
    expect(vieja.cuerpo.error.codigo).toBe('prueba_desactualizada');
    expect([sinHuella.estado, malEscrita.estado]).toEqual([400, 400]);
  });
});
