import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CampoFueraDelPapel } from '../../../dominio/errores-de-formatos-de-cheque.js';
import { FormatoDeChequeEnUso, FormatoDeChequeInvalido } from '../../../dominio/errores-de-impresion.js';
import { ChequerasEnMemoria } from '../../../pruebas/dobles-de-chequeras.js';
import { ChequesEnMemoria } from '../../../pruebas/dobles-de-cheques.js';
import {
  AjustesFinosEnMemoria,
  FormatosDeChequeEnMemoria,
  LugarDeEmisionFijo,
} from '../../../pruebas/dobles-de-formatos-de-cheque.js';
import { PlantillasDeChequeEnMemoria } from '../../../pruebas/dobles-de-plantillas-de-cheque.js';
import { ActualizarFormatoDeCheque } from './actualizar-formato-de-cheque.js';
import { ArmarPruebaDeAlineacion } from './armar-prueba-de-alineacion.js';
import { CambiarEstadoDeFormatoDeCheque } from './cambiar-estado-de-formato-de-cheque.js';
import { ObtenerFormatoDeCheque } from './consultar-formatos-de-cheque.js';
import { PruebaDesactualizada } from '../../formatos-de-cheque/errores-de-adopcion.js';
import { CrearFormatoDeCheque } from './crear-formato-de-cheque.js';
import { EliminarFormatoDeCheque } from './eliminar-formato-de-cheque.js';
import { MarcarFormatoDeChequeProbado } from './marcar-formato-de-cheque-probado.js';

/** Imprime la hoja de prueba del formato y confirma que quedó alineada. */
async function probar(id: string) {
  const { huella } = await casos.prueba.deUnFormato(operador, id);
  return casos.probado.ejecutar(operador, { formatoId: id, huella });
}

const operador = operadorDePrueba();
let formatos: FormatosDeChequeEnMemoria;
let auditoria: AuditoriaEnMemoria;
let casos: ReturnType<typeof armar>;

function armar() {
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: formatos,
    consultas: formatos,
    plantillas: new PlantillasDeChequeEnMemoria(),
    auditoria,
    reloj: new RelojFijo('2026-11-18'),
    lugarDeEmision: new LugarDeEmisionFijo(),
    chequeras: new ChequerasEnMemoria(new ChequesEnMemoria()),
    ajustesFinos: new AjustesFinosEnMemoria(),
  };
  return {
    crear: new CrearFormatoDeCheque(dependencias),
    actualizar: new ActualizarFormatoDeCheque(dependencias),
    estado: new CambiarEstadoDeFormatoDeCheque(dependencias),
    eliminar: new EliminarFormatoDeCheque(dependencias),
    probado: new MarcarFormatoDeChequeProbado(dependencias),
    obtener: new ObtenerFormatoDeCheque(dependencias),
    prueba: new ArmarPruebaDeAlineacion(dependencias),
  };
}

beforeEach(() => {
  formatos = new FormatosDeChequeEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  casos = armar();
});

const solicitud = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Banrural',
  base: 'cheque_suelto' as const,
  ajustes: {},
  ...cambios,
});

describe('crear y actualizar', () => {
  it('crea el formato con sus ajustes revisados', async () => {
    const creado = await casos.crear.ejecutar(
      operador,
      solicitud({ ajustes: { desplazamiento: { xMm: 2, yMm: -1 } } }),
    );

    expect(creado).toMatchObject({ nombre: 'Banrural', base: 'cheque_suelto', activo: true, probadoEn: null });
    const detalle = await casos.obtener.ejecutar(operador, creado.id);
    expect(detalle.resuelto?.desplazamiento).toEqual({ xMm: 2, yMm: -1 });
  });

  it('rechaza ajustes inválidos y un campo libre', async () => {
    await expect(casos.crear.ejecutar(operador, solicitud({ ajustes: { letra: { tamanoPt: 99 } } }))).rejects.toThrow(
      FormatoDeChequeInvalido,
    );
    await expect(
      casos.crear.ejecutar(
        operador,
        solicitud({ ajustes: { anotacion: { xMm: 1, yMm: 1, anchoMm: 5, visible: true } } }),
      ),
    ).rejects.toThrow(FormatoDeChequeInvalido);
  });

  it('la prueba vale por huella: cambiar los ajustes la deja sin probar y deshacer el cambio la recupera', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    const probado = await probar(creado.id);
    expect(probado).toMatchObject({ probado: true, probadoEn: expect.any(String) });
    const actualizar = (cambios: Record<string, unknown>) =>
      casos.actualizar.ejecutar(operador, { formatoId: creado.id, solicitud: solicitud(cambios) });

    const soloNombre = await actualizar({ nombre: 'Otro nombre' });
    const conAjustes = await actualizar({ ajustes: { desplazamiento: { xMm: 3 } } });
    const deshecho = await actualizar({ ajustes: {} });

    expect(soloNombre.probado).toBe(true);
    expect(conAjustes).toMatchObject({ probado: false, probadoEn: null });
    expect(deshecho.probado).toBe(true);
    expect(auditoria.entradas).toEqual([]);
  });

  it('confirmar «quedó alineada» guarda quién la confirmó y rechaza una huella que ya no es la del formato', async () => {
    const creado = await casos.crear.ejecutar(operador, solicitud());
    const { huella } = await casos.prueba.deUnFormato(operador, creado.id);
    await casos.actualizar.ejecutar(operador, {
      formatoId: creado.id,
      solicitud: solicitud({ ajustes: { desplazamiento: { xMm: 1 } } }),
    });

    await expect(casos.probado.ejecutar(operador, { formatoId: creado.id, huella })).rejects.toThrow(
      PruebaDesactualizada,
    );
    await probar(creado.id);

    expect((await formatos.buscar(Identificador.desde(creado.id)))!.instantanea()).toMatchObject({
      probadoPor: operador.usuarioId,
    });
  });

  it('un campo fuera del papel se rechaza al crear y al actualizar, y no se guarda', async () => {
    const fuera = { ajustes: { desplazamiento: { xMm: 20 } } };
    await expect(casos.crear.ejecutar(operador, solicitud(fuera))).rejects.toThrow(CampoFueraDelPapel);

    const creado = await casos.crear.ejecutar(operador, solicitud());
    await expect(
      casos.actualizar.ejecutar(operador, { formatoId: creado.id, solicitud: solicitud(fuera) }),
    ).rejects.toThrow(CampoFueraDelPapel);
    expect((await casos.obtener.ejecutar(operador, creado.id)).resuelto?.desplazamiento).toEqual({ xMm: 0, yMm: 0 });
  });

  it('al guardar se exige un decimal en las medidas, al crear y al actualizar', async () => {
    const dosDecimales = { ajustes: { beneficiario: { xMm: 30.25 } } };
    const creado = await casos.crear.ejecutar(operador, solicitud());

    await expect(casos.crear.ejecutar(operador, solicitud(dosDecimales))).rejects.toThrow(FormatoDeChequeInvalido);
    await expect(
      casos.actualizar.ejecutar(operador, { formatoId: creado.id, solicitud: solicitud(dosDecimales) }),
    ).rejects.toThrow(FormatoDeChequeInvalido);
  });

  it('un formato que no existe no se actualiza', async () => {
    await expect(
      casos.actualizar.ejecutar(operador, { formatoId: crypto.randomUUID(), solicitud: solicitud() }),
    ).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('inactivar, reactivar y eliminar dejan auditoría', () => {
  it('inactivar y reactivar se auditan una vez cada uno', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());

    const inactivo = await casos.estado.ejecutar(operador, { formatoId: id, activo: false });
    const reactivado = await casos.estado.ejecutar(operador, { formatoId: id, activo: true });

    expect(inactivo.activo).toBe(false);
    expect(reactivado.activo).toBe(true);
    expect(auditoria.entradas.map((e) => [e.recurso, e.accion])).toEqual([
      ['bancos.formatos-de-cheque', 'inactivar'],
      ['bancos.formatos-de-cheque', 'reactivar'],
    ]);
  });

  it('elimina uno que ninguna chequera usa y lo audita con cómo estaba', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());

    await casos.eliminar.ejecutar(operador, { formatoId: id, motivo: 'Ya no se usa' });

    await expect(formatos.obtener(id)).rejects.toThrow(RecursoNoEncontrado);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'bancos.formatos-de-cheque',
        accion: 'eliminar',
        motivo: 'Ya no se usa',
        anterior: expect.objectContaining({ nombre: 'Banrural' }),
      }),
    ]);
  });

  it('uno que alguna chequera usa no se elimina: se inactiva', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());
    formatos.usos.set(id, 2);

    await expect(casos.eliminar.ejecutar(operador, { formatoId: id, motivo: 'Prueba' })).rejects.toThrow(
      FormatoDeChequeEnUso,
    );
    expect(auditoria.entradas).toEqual([]);
  });
});

describe('la prueba de alineación', () => {
  it('imprime los datos de muestra sin valor y avisa si el formato nunca se probó', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());

    const hoja = await casos.prueba.deUnFormato(operador, id);

    expect(hoja.probado).toBe(false);
    const beneficiario = hoja.cheque.campos.find((c) => c.clave === 'beneficiario')!;
    expect(beneficiario.texto.startsWith('PRUEBA — SIN VALOR*')).toBe(true);
    expect(hoja.cheque.campos.find((c) => c.clave === 'fecha')?.texto).toBe('Guatemala, 18 de noviembre de 2026');
    expect(hoja.reglaMm).toBe(10);
  });

  it('después de «quedó alineada» sale probado', async () => {
    const { id } = await casos.crear.ejecutar(operador, solicitud());
    await probar(id);

    expect((await casos.prueba.deUnFormato(operador, id)).probado).toBe(true);
  });

  it('una plantilla de fábrica sin formato propio siempre sale sin probar; una clave inventada no existe', async () => {
    const hoja = await casos.prueba.deUnaPlantilla(operador, 'voucher_carta_en_medio');

    expect(hoja).toMatchObject({ probado: false });
    await expect(casos.prueba.deUnaPlantilla(operador, 'de_otro_banco')).rejects.toThrow(RecursoNoEncontrado);
  });
});
