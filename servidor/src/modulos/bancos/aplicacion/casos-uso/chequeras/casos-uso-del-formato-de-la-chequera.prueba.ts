import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CampoFueraDelPapel } from '../../../dominio/errores-de-formatos-de-cheque.js';
import { FormatoDeChequeInactivo, FormatoDeChequeInvalido } from '../../../dominio/errores-de-impresion.js';
import { EscenarioDelFormatoDeLaChequera } from '../../../pruebas/escenario-del-formato-de-la-chequera.js';
import { AjustesNoCabenEnElFormato, PlantillaNoDisponible } from '../../formatos-de-cheque/errores-de-adopcion.js';

let e: EscenarioDelFormatoDeLaChequera;

beforeEach(() => {
  e = new EscenarioDelFormatoDeLaChequera();
});

const directa = (chequeraId: string, plantillaDeCheque: string, ajuste?: Record<string, unknown>) => ({
  chequeraId,
  formatoDeChequeId: null,
  plantillaDeCheque,
  ajuste,
});

describe('asignar el formato a la chequera', () => {
  it('asigna un formato de la cuenta y luego una plantilla de fábrica, que se fija en su última versión', async () => {
    const chequera = await e.chequera();
    const formato = await e.formatoNuevo();

    const conFormato = await e.asignar.ejecutar(e.operador, {
      chequeraId: chequera.id,
      formatoDeChequeId: formato.id.valor,
      plantillaDeCheque: null,
    });
    const conPlantilla = await e.asignar.ejecutar(e.operador, directa(chequera.id, 'voucher_carta_arriba'));

    expect(conFormato).toMatchObject({ formatoDeChequeId: formato.id.valor, versionDePlantilla: null });
    expect(conPlantilla).toMatchObject({
      formatoDeChequeId: null,
      plantillaDeCheque: 'voucher_carta_arriba',
      versionDePlantilla: 1,
      ajusteFinoVaciado: false,
    });
  });

  it('un formato que no se ve (otra cuenta) no se encuentra, y uno inactivo no se asigna', async () => {
    const chequera = await e.chequera();
    const inactivo = await e.formatoNuevo();
    inactivo.inactivar();
    await e.formatos.guardar(inactivo);

    const asignar = (formatoDeChequeId: string) =>
      e.asignar.ejecutar(e.operador, { chequeraId: chequera.id, formatoDeChequeId, plantillaDeCheque: null });

    await expect(asignar(crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
    await expect(asignar(inactivo.id.valor)).rejects.toThrow(FormatoDeChequeInactivo);
  });

  it('una base que no existe no se encuentra y una que soporte retiró no se elige', async () => {
    const chequera = await e.chequera();
    await e.retirarBase('cheque_suelto_casillas');

    await expect(e.asignar.ejecutar(e.operador, directa(chequera.id, 'de_otro_banco'))).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto_casillas'))).rejects.toThrow(
      PlantillaNoDisponible,
    );
  });

  it('volver a mandar la misma plantilla no la pasa a la versión nueva: eso es adoptar', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto'));
    await e.publicarVersion('cheque_suelto', (formato) => formato);

    const otra = await e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto'));

    expect(otra.versionDePlantilla).toBe(1);
  });
});

describe('el ajuste fino de la chequera', () => {
  it('se guarda la salida del esquema, también sobre una base directa, y se conserva si no se manda', async () => {
    const chequera = await e.chequera();

    const ajustada = await e.asignar.ejecutar(
      e.operador,
      directa(chequera.id, 'cheque_suelto', { desplazamiento: { xMm: 2, yMm: -1 }, beneficiario: { yMm: 25.5 } }),
    );
    const sinTocar = await e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto'));

    expect(ajustada.tieneAjusteFino).toBe(true);
    expect(sinTocar.tieneAjusteFino).toBe(true);
    const capas = await e.formato.ejecutar(e.operador, chequera.id);
    expect(capas.capas.ajusteDeLaChequera).toEqual({
      desplazamiento: { xMm: 2, yMm: -1 },
      beneficiario: { yMm: 25.5 },
    });
    expect(capas.origenes['beneficiario.yMm']).toBe('chequera');
    expect(capas.origenes['beneficiario.xMm']).toBe('base');
  });

  it('solo cambia posiciones: forma, papel, null o llaves ajenas se rechazan, y no se guarda nada', async () => {
    const chequera = await e.chequera();
    const intentar = (ajuste: Record<string, unknown>) =>
      e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto', ajuste));

    await expect(intentar({ papel: { anchoMm: 100 } })).rejects.toThrow(FormatoDeChequeInvalido);
    await expect(intentar({ beneficiario: { visible: false } })).rejects.toThrow(FormatoDeChequeInvalido);
    await expect(intentar({ talonConcepto: null })).rejects.toThrow(FormatoDeChequeInvalido);
    await expect(intentar({ beneficiario: { xMm: 30.25 } })).rejects.toThrow(/un decimal/);
    await expect(intentar({ talonConcepto: { xMm: 20 } })).rejects.toThrow(/campos que el formato no tiene/);
    await expect(intentar({ desplazamiento: { xMm: 20 } })).rejects.toThrow(CampoFueraDelPapel);
    expect((await e.chequeras.obtener(chequera.id)).tieneAjusteFino).toBe(false);
  });

  it('cambiar a otra base vacía el ajuste, lo dice y lo audita con el ajuste y la prueba que tenía', async () => {
    const chequera = await e.chequera(1, 10, 'A');
    await e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto', { desplazamiento: { xMm: 2 } }));
    const { huella } = await e.hoja.ejecutar(e.operador, chequera.id);
    await e.probar.ejecutar(e.operador, { chequeraId: chequera.id, huella });

    const cambiada = await e.asignar.ejecutar(e.operador, directa(chequera.id, 'voucher_carta_arriba'));

    expect(cambiada).toMatchObject({ ajusteFinoVaciado: true, tieneAjusteFino: false });
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.chequeras',
        accion: 'quitar',
        registroId: chequera.id,
        anterior: expect.objectContaining({
          serie: 'A',
          ajusteDeFormato: { desplazamiento: { xMm: 2 } },
          huellaProbada: huella,
        }),
      }),
    ]);
  });

  it('seguir en la misma base conserva el ajuste; quitarlo todo con {} se audita', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto', { desplazamiento: { xMm: 2 } }));
    const formato = await e.formatoNuevo('cheque_suelto');

    const mismaBase = await e.asignar.ejecutar(e.operador, {
      chequeraId: chequera.id,
      formatoDeChequeId: formato.id.valor,
      plantillaDeCheque: null,
    });
    const sinAjuste = await e.asignar.ejecutar(e.operador, {
      chequeraId: chequera.id,
      formatoDeChequeId: formato.id.valor,
      plantillaDeCheque: null,
      ajuste: {},
    });

    expect(mismaBase).toMatchObject({ ajusteFinoVaciado: false, tieneAjusteFino: true });
    expect(sinAjuste.tieneAjusteFino).toBe(false);
    expect(e.auditoria.entradas.map((entrada) => entrada.accion)).toEqual(['quitar']);
  });

  it('otro formato de la misma base donde el ajuste ya no cabe se rechaza', async () => {
    const chequera = await e.chequera();
    await e.asignar.ejecutar(e.operador, directa(chequera.id, 'cheque_suelto', { desplazamiento: { xMm: 3 } }));
    const angosto = await e.formatoNuevo('cheque_suelto', { montoEnLetras: { anchoMm: 148 } });

    await expect(
      e.asignar.ejecutar(e.operador, {
        chequeraId: chequera.id,
        formatoDeChequeId: angosto.id.valor,
        plantillaDeCheque: null,
      }),
    ).rejects.toThrow(AjustesNoCabenEnElFormato);
  });
});

describe('crear una chequera', () => {
  it('toma el formato y el ajuste fino de la última chequera de la misma cuenta, pero no su prueba', async () => {
    const primera = await e.chequera();
    expect(primera.plantillaDeCheque).toBeNull();
    await e.asignar.ejecutar(e.operador, directa(primera.id, 'cheque_suelto_casillas', { desplazamiento: { yMm: 1 } }));
    const { huella } = await e.hoja.ejecutar(e.operador, primera.id);
    await e.probar.ejecutar(e.operador, { chequeraId: primera.id, huella });

    const segunda = await e.chequera(11, 20);

    expect(segunda).toMatchObject({
      plantillaDeCheque: 'cheque_suelto_casillas',
      versionDePlantilla: 1,
      tieneAjusteFino: true,
    });
    const capas = await e.formato.ejecutar(e.operador, segunda.id);
    expect(capas).toMatchObject({ probado: false, motivoSinProbar: expect.stringContaining('Nunca') });
  });
});
