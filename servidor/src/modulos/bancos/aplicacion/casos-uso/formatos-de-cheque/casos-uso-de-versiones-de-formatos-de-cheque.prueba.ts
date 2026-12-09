import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { RelojFijo, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { FormatoDeCheque } from '../../../dominio/formatos-de-cheque/tipos.js';
import { AjustesFinosEnMemoria, LugarDeEmisionFijo } from '../../../pruebas/dobles-de-formatos-de-cheque.js';
import { EscenarioDelFormatoDeLaChequera } from '../../../pruebas/escenario-del-formato-de-la-chequera.js';
import {
  AjustesNoCabenEnElFormato,
  AjustesNoCabenEnLaVersion,
  FormatoConAjustesFinos,
  PlantillaNoDisponible,
  VersionDeBaseNoAdoptable,
  VersionYaAdoptada,
} from '../../formatos-de-cheque/errores-de-adopcion.js';
import { ActualizarFormatoDeCheque } from './actualizar-formato-de-cheque.js';
import { AdoptarVersionDelFormato } from './adoptar-version-del-formato.js';
import { ListarFormatosDeCheque } from './consultar-formatos-de-cheque.js';
import { CrearFormatoDeCheque } from './crear-formato-de-cheque.js';

let e: EscenarioDelFormatoDeLaChequera;
let ajustesFinos: AjustesFinosEnMemoria;
let casos: ReturnType<typeof armar>;

function armar() {
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: e.formatos,
    consultas: e.formatos,
    plantillas: e.plantillas,
    auditoria: e.auditoria,
    reloj: new RelojFijo('2026-12-02'),
    lugarDeEmision: new LugarDeEmisionFijo(),
    chequeras: e.chequeras,
    ajustesFinos,
  };
  return {
    crear: new CrearFormatoDeCheque(dependencias),
    actualizar: new ActualizarFormatoDeCheque(dependencias),
    adoptar: new AdoptarVersionDelFormato(dependencias),
    listar: new ListarFormatosDeCheque(dependencias),
  };
}

beforeEach(() => {
  e = new EscenarioDelFormatoDeLaChequera();
  ajustesFinos = new AjustesFinosEnMemoria();
  casos = armar();
});

const solicitud = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Banrural',
  base: 'cheque_suelto',
  ajustes: {},
  ...cambios,
});

/** Una versión nueva donde el monto en letras queda a 2 mm del borde: un desplazamiento de 3 mm ya no cabe. */
const conMontoAngosto = (formato: FormatoDeCheque): FormatoDeCheque => ({
  ...formato,
  montoEnLetras: { ...formato.montoEnLetras, anchoMm: 148 },
});

describe('crear un formato con una base', () => {
  it('fija la última versión activa de la base', async () => {
    await e.publicarVersion('cheque_suelto', (formato) => formato);

    const creado = await casos.crear.ejecutar(e.operador, solicitud());

    expect(creado).toMatchObject({ base: 'cheque_suelto', versionDeBase: 2, probado: false, versionNueva: null });
  });

  it('una base que no existe no se encuentra y una que soporte retiró no se elige', async () => {
    await e.retirarBase('cheque_suelto_casillas');

    await expect(casos.crear.ejecutar(e.operador, solicitud({ base: 'de_otro_banco' }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(casos.crear.ejecutar(e.operador, solicitud({ base: 'cheque_suelto_casillas' }))).rejects.toThrow(
      PlantillaNoDisponible,
    );
  });
});

describe('adoptar una versión nueva de la base', () => {
  it('pasa a la última versión activa, queda sin probar y se audita con la versión y la prueba que tenía', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    const numero = await e.publicarVersion('cheque_suelto', (formato) => ({
      ...formato,
      beneficiario: { ...formato.beneficiario, yMm: 25 },
    }));
    const conAviso = (await casos.listar.ejecutar(e.operador))[0]!;

    const adoptado = await casos.adoptar.ejecutar(e.operador, { formatoId: id, version: numero });

    expect(conAviso.versionNueva).toEqual({ version: 2, motivo: 'Se movieron medidas' });
    expect(adoptado).toMatchObject({ versionDeBase: 2, versionNueva: null, probado: false });
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.formatos-de-cheque',
        accion: 'adoptar',
        registroId: id,
        anterior: expect.objectContaining({ versionDeBase: 1, huellaProbada: null }),
      }),
    ]);
  });

  it('rechaza una versión que no es la última, una inactiva, o la que ya usa', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    await e.publicarVersion('cheque_suelto', (formato) => formato);
    const ultima = await e.publicarVersion('cheque_suelto', (formato) => formato);

    await expect(casos.adoptar.ejecutar(e.operador, { formatoId: id, version: 2 })).rejects.toThrow(
      VersionDeBaseNoAdoptable,
    );
    await expect(casos.adoptar.ejecutar(e.operador, { formatoId: id, version: 1 })).rejects.toThrow(
      VersionDeBaseNoAdoptable,
    );
    await casos.adoptar.ejecutar(e.operador, { formatoId: id, version: ultima });
    await expect(casos.adoptar.ejecutar(e.operador, { formatoId: id, version: ultima })).rejects.toThrow(
      VersionYaAdoptada,
    );
    await e.retirarBase('cheque_suelto');
    await expect(casos.adoptar.ejecutar(e.operador, { formatoId: id, version: ultima + 1 })).rejects.toThrow(
      VersionDeBaseNoAdoptable,
    );
    expect(e.auditoria.entradas).toHaveLength(1);
  });

  it('un formato que no existe no se adopta', async () => {
    await expect(casos.adoptar.ejecutar(e.operador, { formatoId: crypto.randomUUID(), version: 2 })).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });

  it('con el ajuste de una chequera de la empresa que ya no cabe, rechaza y dice cuál; no adopta ni audita', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    const chequera = await e.chequera(1, 10, 'A');
    ajustesFinos.agregar(id, {
      chequeraId: chequera.id,
      empresaId: e.operador.empresaId,
      ajuste: { desplazamiento: { xMm: 3 } },
    });
    const numero = await e.publicarVersion('cheque_suelto', conMontoAngosto);

    const intento = casos.adoptar.ejecutar(e.operador, { formatoId: id, version: numero });

    await expect(intento).rejects.toThrow(AjustesNoCabenEnLaVersion);
    await expect(intento).rejects.toMatchObject({ detalles: { chequeras: ['A1-10'], deOtrasEmpresas: 0 } });
    expect((await casos.listar.ejecutar(e.operador))[0]!.versionDeBase).toBe(1);
    expect(e.auditoria.entradas).toEqual([]);
  });

  it('dos empresas de la cuenta: el ajuste de otra empresa que no cabe lo rechaza, sin su serie', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    ajustesFinos.agregar(id, {
      chequeraId: crypto.randomUUID(),
      empresaId: crypto.randomUUID(),
      ajuste: { desplazamiento: { xMm: 3 } },
    });
    const numero = await e.publicarVersion('cheque_suelto', conMontoAngosto);

    const intento = casos.adoptar.ejecutar(e.operador, { formatoId: id, version: numero });

    await expect(intento).rejects.toThrow(/1 chequera de otras empresas de la cuenta/);
    await expect(intento).rejects.toMatchObject({ detalles: { chequeras: [], deOtrasEmpresas: 1 } });
  });

  it('un ajuste que sigue cabiendo no estorba', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    ajustesFinos.agregar(id, {
      chequeraId: crypto.randomUUID(),
      empresaId: crypto.randomUUID(),
      ajuste: { desplazamiento: { xMm: 1 } },
    });
    const numero = await e.publicarVersion('cheque_suelto', conMontoAngosto);

    expect(await casos.adoptar.ejecutar(e.operador, { formatoId: id, version: numero })).toMatchObject({
      versionDeBase: 2,
    });
  });
});

describe('cambiar un formato que las chequeras ajustan', () => {
  it('cambiar de base con ajustes finos se rechaza y dice cuántas chequeras lo ajustan', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    ajustesFinos.agregar(id, {
      chequeraId: crypto.randomUUID(),
      empresaId: crypto.randomUUID(),
      ajuste: { desplazamiento: { xMm: 1 } },
    });

    const intento = casos.actualizar.ejecutar(e.operador, {
      formatoId: id,
      solicitud: solicitud({ base: 'cheque_suelto_casillas' }),
    });

    await expect(intento).rejects.toThrow(FormatoConAjustesFinos);
    await expect(intento).rejects.toThrow(/Lo ajustan 1 chequera:/);
  });

  it('sin ajustes finos cambia de base y toma la última versión activa de la nueva', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    await e.publicarVersion('cheque_suelto_casillas', (formato) => formato);

    const cambiado = await casos.actualizar.ejecutar(e.operador, {
      formatoId: id,
      solicitud: solicitud({ base: 'cheque_suelto_casillas' }),
    });

    expect(cambiado).toMatchObject({ base: 'cheque_suelto_casillas', versionDeBase: 2 });
  });

  it('editar los ajustes de la cuenta revisa el ajuste fino de las chequeras de todas las empresas', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    ajustesFinos.agregar(id, {
      chequeraId: crypto.randomUUID(),
      empresaId: crypto.randomUUID(),
      ajuste: { desplazamiento: { xMm: 3 } },
    });

    const intento = casos.actualizar.ejecutar(e.operador, {
      formatoId: id,
      solicitud: solicitud({ ajustes: { montoEnLetras: { anchoMm: 148 } } }),
    });

    await expect(intento).rejects.toThrow(AjustesNoCabenEnElFormato);
    expect((await casos.listar.ejecutar(e.operador))[0]!.ajustes).toEqual({});
  });

  it('el formato sigue en su versión mientras no la adopte: lo que se resuelve es la versión fijada', async () => {
    const { id } = await casos.crear.ejecutar(e.operador, solicitud());
    await e.publicarVersion('cheque_suelto', (formato) => ({
      ...formato,
      beneficiario: { ...formato.beneficiario, yMm: 30 },
    }));

    const editado = await casos.actualizar.ejecutar(e.operador, {
      formatoId: id,
      solicitud: solicitud({ nombre: 'Otro' }),
    });

    expect(editado).toMatchObject({ versionDeBase: 1, versionNueva: { version: 2 } });
  });
});
