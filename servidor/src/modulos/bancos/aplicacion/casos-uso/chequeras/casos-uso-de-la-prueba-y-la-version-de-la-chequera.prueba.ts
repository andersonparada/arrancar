import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ChequeraSinFormatoDeImpresion } from '../../../dominio/errores-de-impresion.js';
import { EscenarioDelFormatoDeLaChequera } from '../../../pruebas/escenario-del-formato-de-la-chequera.js';
import {
  AjustesNoCabenEnLaVersion,
  ChequeraSinPlantillaDirecta,
  PlantillaNoDisponible,
  PruebaDesactualizada,
  VersionYaAdoptada,
} from '../../formatos-de-cheque/errores-de-adopcion.js';

let e: EscenarioDelFormatoDeLaChequera;

beforeEach(() => {
  e = new EscenarioDelFormatoDeLaChequera();
});

const directa = (chequeraId: string, ajuste?: Record<string, unknown>) => ({
  chequeraId,
  formatoDeChequeId: null,
  plantillaDeCheque: 'cheque_suelto',
  ajuste,
});

async function probada(ajuste?: Record<string, unknown>) {
  const chequera = await e.chequera(1, 10, 'A');
  await e.asignar.ejecutar(e.operador, directa(chequera.id, ajuste));
  const { huella } = await e.hoja.ejecutar(e.operador, chequera.id);
  await e.probar.ejecutar(e.operador, { chequeraId: chequera.id, huella });
  return { chequera, huella };
}

describe('la prueba de alineación de la chequera', () => {
  it('con la base directa también puede quedar probada, y guarda quién la confirmó', async () => {
    const { chequera, huella } = await probada();

    const capas = await e.formato.ejecutar(e.operador, chequera.id);

    expect(capas).toMatchObject({ huella, probado: true, motivoSinProbar: null });
    expect(e.chequeras.instantaneaDe(chequera.id)).toMatchObject({
      huellaProbada: huella,
      probadoPor: e.operador.usuarioId,
    });
  });

  it('sin hacerla avisa que nunca se hizo', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id));

    const capas = await e.formato.ejecutar(e.operador, chequera.id);

    expect(capas).toMatchObject({
      probado: false,
      motivoSinProbar: 'Nunca se hizo la prueba de alineación de este formato.',
    });
  });

  it('una huella que ya no es la del formato actual se rechaza', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id));
    const { huella } = await e.hoja.ejecutar(e.operador, chequera.id);
    await e.asignar.ejecutar(e.operador, directa(chequera.id, { desplazamiento: { xMm: 1 } }));

    await expect(e.probar.ejecutar(e.operador, { chequeraId: chequera.id, huella })).rejects.toThrow(
      PruebaDesactualizada,
    );
  });

  it('cambiar el ajuste la deja sin probar y deshacer el cambio la recupera', async () => {
    const { chequera } = await probada();

    await e.asignar.ejecutar(e.operador, directa(chequera.id, { desplazamiento: { xMm: 1 } }));
    const movida = await e.formato.ejecutar(e.operador, chequera.id);
    await e.asignar.ejecutar(e.operador, directa(chequera.id, {}));
    const deshecha = await e.formato.ejecutar(e.operador, chequera.id);

    expect(movida).toMatchObject({
      probado: false,
      motivoSinProbar: 'El ajuste de la chequera A1-10 cambió después de su prueba.',
    });
    expect(deshecha.probado).toBe(true);
  });

  it('la prueba del formato de la cuenta vale para las chequeras sin ajuste y no para las que lo tienen', async () => {
    const formato = await e.formatoNuevo();
    const sinAjuste = await e.chequera(1, 10, 'A');
    const conAjuste = await e.chequera(11, 20, 'B');
    for (const { id } of [sinAjuste, conAjuste]) {
      await e.asignar.ejecutar(e.operador, {
        chequeraId: id,
        formatoDeChequeId: formato.id.valor,
        plantillaDeCheque: null,
      });
    }
    await e.asignar.ejecutar(e.operador, {
      chequeraId: conAjuste.id,
      formatoDeChequeId: formato.id.valor,
      plantillaDeCheque: null,
      ajuste: { desplazamiento: { xMm: 2 } },
    });
    const huellaDelFormato = (await e.hoja.ejecutar(e.operador, sinAjuste.id)).huella;
    formato.marcarProbado({ huella: huellaDelFormato, por: e.operador.usuarioId, cuando: new Date() });
    await e.formatos.guardar(formato);

    expect((await e.formato.ejecutar(e.operador, sinAjuste.id)).probado).toBe(true);
    const sinProbar = await e.formato.ejecutar(e.operador, conAjuste.id);
    expect(sinProbar).toMatchObject({ probado: false, motivoSinProbar: expect.stringContaining('Nunca') });
  });

  it('una chequera sin formato o que no existe no se prueba', async () => {
    const chequera = await e.chequera();

    await expect(e.formato.ejecutar(e.operador, chequera.id)).rejects.toThrow(ChequeraSinFormatoDeImpresion);
    await expect(e.hoja.ejecutar(e.operador, crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('las capas, los huérfanos y los avisos', () => {
  it('un ajuste que la cuenta dejó sin dónde aplicarse es huérfano: no falla ni cuenta, y se informa', async () => {
    const chequera = await e.chequera();
    const formato = await e.formatoNuevo('voucher_carta_en_medio');
    const asignacion = { chequeraId: chequera.id, formatoDeChequeId: formato.id.valor, plantillaDeCheque: null };
    await e.asignar.ejecutar(e.operador, {
      ...asignacion,
      ajuste: { talonConcepto: { xMm: 20 }, beneficiario: { xMm: 26 } },
    });
    const antes = await e.formato.ejecutar(e.operador, chequera.id);
    const propiedades = formato.instantanea();
    formato.cambiarDatos({ nombre: propiedades.nombre, base: propiedades.base, ajustes: { talonConcepto: null } }, 1);
    await e.formatos.guardar(formato);

    const despues = await e.formato.ejecutar(e.operador, chequera.id);

    expect(antes.huerfanos).toEqual([]);
    expect(despues.huerfanos).toEqual(['talonConcepto.xMm']);
    expect(despues.resuelto.talonConcepto).toBeNull();
    expect(despues.resuelto.beneficiario.xMm).toBe(26);
    expect(despues.origenes['beneficiario.xMm']).toBe('chequera');
    expect(despues.origenes['talonConcepto']).toBe('cuenta');
    expect(despues.avisos).toEqual([expect.stringContaining('talonConcepto.xMm')]);
  });

  it('avisa de una versión nueva de la base y de que soporte la retiró, sin bloquear', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id));
    await e.publicarVersion('cheque_suelto', (formato) => ({
      ...formato,
      beneficiario: { ...formato.beneficiario, yMm: 25 },
    }));

    const nueva = await e.formato.ejecutar(e.operador, chequera.id);
    await e.retirarBase('cheque_suelto');
    const retirada = await e.formato.ejecutar(e.operador, chequera.id);

    expect(nueva.avisos).toEqual([expect.stringContaining('versión 1, que es la que se probó')]);
    expect(retirada.avisos).toEqual([expect.stringContaining('Soporte retiró esta base')]);
  });

  it('adoptar la versión después de la prueba lo dice', async () => {
    const { chequera } = await probada();
    await e.publicarVersion('cheque_suelto', (formato) => ({
      ...formato,
      beneficiario: { ...formato.beneficiario, yMm: 25 },
    }));
    await e.adoptar.ejecutar(e.operador, chequera.id);

    const capas = await e.formato.ejecutar(e.operador, chequera.id);

    expect(capas).toMatchObject({
      probado: false,
      base: { clave: 'cheque_suelto', version: 2 },
      motivoSinProbar: 'Adoptó la versión 2 de la base después de la prueba.',
    });
  });
});

describe('adoptar la versión nueva de la base directa', () => {
  it('pasa a la última versión activa, queda sin probar y se audita con lo que tenía', async () => {
    const { chequera, huella } = await probada();
    await e.publicarVersion('cheque_suelto', (formato) => ({
      ...formato,
      beneficiario: { ...formato.beneficiario, yMm: 25 },
    }));

    const adoptada = await e.adoptar.ejecutar(e.operador, chequera.id);

    expect(adoptada.versionDePlantilla).toBe(2);
    expect((await e.formato.ejecutar(e.operador, chequera.id)).probado).toBe(false);
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.chequeras',
        accion: 'adoptar',
        anterior: expect.objectContaining({
          versionDePlantilla: 1,
          huellaProbada: huella,
          probadoPor: e.operador.usuarioId,
        }),
      }),
    ]);
  });

  it('rechaza si ya usa la última, si usa un formato de la cuenta o si soporte retiró la base', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id));
    await expect(e.adoptar.ejecutar(e.operador, chequera.id)).rejects.toThrow(VersionYaAdoptada);

    await e.retirarBase('cheque_suelto');
    await expect(e.adoptar.ejecutar(e.operador, chequera.id)).rejects.toThrow(PlantillaNoDisponible);

    const formato = await e.formatoNuevo();
    await e.asignar.ejecutar(e.operador, {
      chequeraId: chequera.id,
      formatoDeChequeId: formato.id.valor,
      plantillaDeCheque: null,
    });
    await expect(e.adoptar.ejecutar(e.operador, chequera.id)).rejects.toThrow(ChequeraSinPlantillaDirecta);
  });

  it('con un ajuste que ya no cabe en la versión nueva no adopta', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id, { desplazamiento: { xMm: 3 } }));
    await e.publicarVersion('cheque_suelto', (formato) => ({
      ...formato,
      montoEnLetras: { ...formato.montoEnLetras, anchoMm: 148 },
    }));

    await expect(e.adoptar.ejecutar(e.operador, chequera.id)).rejects.toThrow(AjustesNoCabenEnLaVersion);
    expect((await e.chequeras.obtener(chequera.id)).versionDePlantilla).toBe(1);
    expect(e.auditoria.entradas).toEqual([]);
  });
});
