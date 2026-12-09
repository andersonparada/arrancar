import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CampoFueraDelPapel } from '../../../dominio/errores-de-formatos-de-cheque.js';
import { FormatoDeChequeInvalido } from '../../../dominio/errores-de-impresion.js';
import { plantillaDeFabrica } from '../../../dominio/formatos-de-cheque/semilla-de-plantillas.js';
import { PlantillasDeChequeEnMemoria } from '../../../pruebas/dobles-de-plantillas-de-cheque.js';
import {
  PlantillaDeChequeInactiva,
  PlantillaDeChequeYaExiste,
  PlantillaNuevaIncompleta,
  PlantillaSinCambioDeEstado,
  PlantillaSinVersionDeFabrica,
  VersionDePlantillaDesactualizada,
} from '../../formatos-de-cheque/errores-de-plantillas.js';
import { ArmarPruebaDeVersion } from './armar-prueba-de-version.js';
import { CambiarEstadoDePlantilla } from './cambiar-estado-de-plantilla.js';
import {
  ListarPlantillasDeSoporte,
  ListarVersionesDePlantilla,
  ObtenerVersionDePlantilla,
} from './consultar-plantillas-de-soporte.js';
import { CrearPlantillaDeCheque } from './crear-plantilla-de-cheque.js';
import { PublicarVersionDePlantilla } from './publicar-version-de-plantilla.js';
import { VolverALaDeFabrica } from './volver-a-la-de-fabrica.js';

const soporte = operadorDePrueba({ esSuperacceso: true });
const deCuenta = operadorDePrueba();
let plantillas: PlantillasDeChequeEnMemoria;
let casos: ReturnType<typeof armar>;

function armar() {
  const dependencias = { unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), repositorio: plantillas };
  return {
    listar: new ListarPlantillasDeSoporte(dependencias),
    versiones: new ListarVersionesDePlantilla(dependencias),
    version: new ObtenerVersionDePlantilla(dependencias),
    crear: new CrearPlantillaDeCheque(dependencias),
    publicar: new PublicarVersionDePlantilla(dependencias),
    estado: new CambiarEstadoDePlantilla(dependencias),
    deFabrica: new VolverALaDeFabrica(dependencias),
    prueba: new ArmarPruebaDeVersion(dependencias),
  };
}

beforeEach(() => {
  plantillas = new PlantillasDeChequeEnMemoria();
  casos = armar();
});

const formato = () => structuredClone(plantillaDeFabrica('cheque_suelto').formato);
const nueva = (cambios: Record<string, unknown> = {}) => ({
  clave: 'mi_base',
  nombre: 'Mi base',
  descripcion: 'Una base',
  formato: formato(),
  ...cambios,
});
const publicacion = (cambios: Record<string, unknown> = {}) => ({
  clave: 'mi_base',
  basadaEn: 1,
  nombre: 'Mi base',
  descripcion: 'Una base',
  formato: formato(),
  motivo: 'Se corrió',
  ...cambios,
});

describe('solo soporte', () => {
  it('cada caso de uso rechaza a quien no es de soporte, antes de tocar la base', async () => {
    const llamadas = [
      casos.listar.ejecutar(deCuenta),
      casos.versiones.ejecutar(deCuenta, 'cheque_suelto'),
      casos.version.ejecutar(deCuenta, { clave: 'cheque_suelto', numero: 1 }),
      casos.crear.ejecutar(deCuenta, nueva()),
      casos.publicar.ejecutar(deCuenta, publicacion({ clave: 'cheque_suelto' })),
      casos.estado.ejecutar(deCuenta, { clave: 'cheque_suelto', activa: false, motivo: 'x' }),
      casos.deFabrica.ejecutar(deCuenta, { clave: 'cheque_suelto', motivo: 'x' }),
      casos.prueba.ejecutar(deCuenta, { clave: 'cheque_suelto', numero: 1 }),
    ];

    for (const llamada of llamadas) await expect(llamada).rejects.toThrow(AccesoDenegado);
    expect((await plantillas.versiones('cheque_suelto')).length).toBe(1);
  });
});

describe('crear', () => {
  it('crea la base con la versión 1, con el formato revisado', async () => {
    const creada = await casos.crear.ejecutar(soporte, nueva());

    expect(creada).toMatchObject({ clave: 'mi_base', numero: 1, accion: 'publicar', activa: true, motivo: null });
    expect(await plantillas.existe('mi_base')).toBe(true);
  });

  it('copia el formato de la última versión de otra base', async () => {
    await casos.publicar.ejecutar(
      soporte,
      publicacion({ clave: 'cheque_suelto', formato: { ...formato(), desplazamiento: { xMm: 3, yMm: 0 } } }),
    );

    const copia = await casos.crear.ejecutar(soporte, nueva({ formato: undefined, copiaDe: 'cheque_suelto' }));

    expect(copia.formato.desplazamiento).toEqual({ xMm: 3, yMm: 0 });
  });

  it('rechaza clave repetida, copia de una base que no existe y formato con copia o sin ninguno', async () => {
    await expect(casos.crear.ejecutar(soporte, nueva({ clave: 'cheque_suelto' }))).rejects.toThrow(
      PlantillaDeChequeYaExiste,
    );
    await expect(casos.crear.ejecutar(soporte, nueva({ formato: undefined, copiaDe: 'no_hay' }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(casos.crear.ejecutar(soporte, nueva({ copiaDe: 'cheque_suelto' }))).rejects.toThrow(
      PlantillaNuevaIncompleta,
    );
    await expect(casos.crear.ejecutar(soporte, nueva({ formato: undefined }))).rejects.toThrow(
      PlantillaNuevaIncompleta,
    );
    expect(await plantillas.existe('mi_base')).toBe(false);
  });

  it('rechaza un formato que no cumple el esquema, con más de un decimal o fuera del papel', async () => {
    const conExtra = { ...formato(), extra: 1 };
    const conDecimales = { ...formato(), desplazamiento: { xMm: 1.25, yMm: 0 } };
    const muyLejos = { ...formato(), desplazamiento: { xMm: 99, yMm: 0 } };
    const sePasa = { ...formato(), beneficiario: { ...formato().beneficiario, xMm: 170 } };

    await expect(casos.crear.ejecutar(soporte, nueva({ formato: conExtra }))).rejects.toThrow(FormatoDeChequeInvalido);
    await expect(casos.crear.ejecutar(soporte, nueva({ formato: conDecimales }))).rejects.toThrow(
      FormatoDeChequeInvalido,
    );
    await expect(casos.crear.ejecutar(soporte, nueva({ formato: muyLejos }))).rejects.toThrow(FormatoDeChequeInvalido);
    await expect(casos.crear.ejecutar(soporte, nueva({ formato: sePasa }))).rejects.toThrow(CampoFueraDelPapel);
    expect(await plantillas.existe('mi_base')).toBe(false);
  });
});

describe('publicar', () => {
  it('suma la versión siguiente; basadaEn viejo o repetido da desactualizada', async () => {
    const v2 = await casos.publicar.ejecutar(soporte, publicacion({ clave: 'cheque_suelto' }));

    expect(v2.numero).toBe(2);
    await expect(casos.publicar.ejecutar(soporte, publicacion({ clave: 'cheque_suelto' }))).rejects.toThrow(
      VersionDePlantillaDesactualizada,
    );
    await expect(
      casos.publicar.ejecutar(soporte, publicacion({ clave: 'cheque_suelto', basadaEn: 7 })),
    ).rejects.toThrow(VersionDePlantillaDesactualizada);
  });

  it('no publica sobre una base inactiva ni una que no existe', async () => {
    await casos.estado.ejecutar(soporte, { clave: 'cheque_suelto', activa: false, motivo: 'Se retira' });

    await expect(
      casos.publicar.ejecutar(soporte, publicacion({ clave: 'cheque_suelto', basadaEn: 2 })),
    ).rejects.toThrow(PlantillaDeChequeInactiva);
    await expect(casos.publicar.ejecutar(soporte, publicacion({ clave: 'no_hay' }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });
});

describe('inactivar, reactivar y de fábrica', () => {
  it('inactivar y reactivar son versiones con motivo; repetir el estado se rechaza', async () => {
    const inactiva = await casos.estado.ejecutar(soporte, {
      clave: 'cheque_suelto',
      activa: false,
      motivo: 'Se retira',
    });
    await expect(
      casos.estado.ejecutar(soporte, { clave: 'cheque_suelto', activa: false, motivo: 'x' }),
    ).rejects.toThrow(PlantillaSinCambioDeEstado);
    const reactivada = await casos.estado.ejecutar(soporte, { clave: 'cheque_suelto', activa: true, motivo: 'Vuelve' });

    expect(inactiva).toMatchObject({ numero: 2, accion: 'inactivar', activa: false });
    expect(reactivada).toMatchObject({ numero: 3, accion: 'reactivar', activa: true });
    expect(reactivada.huella).toBe((await plantillas.version('cheque_suelto', 1))!.huella);
  });

  it('«de fábrica» publica la semilla; solo para las cuatro de fábrica y si está activa', async () => {
    const semilla = plantillaDeFabrica('cheque_suelto');
    await casos.publicar.ejecutar(
      soporte,
      publicacion({
        clave: 'cheque_suelto',
        nombre: 'Otro',
        formato: { ...formato(), desplazamiento: { xMm: 2, yMm: 2 } },
      }),
    );

    const devuelta = await casos.deFabrica.ejecutar(soporte, { clave: 'cheque_suelto', motivo: 'Se devuelve' });

    expect(devuelta).toMatchObject({ numero: 3, nombre: semilla.nombre, motivo: 'Se devuelve' });
    expect(devuelta.formato).toEqual(semilla.formato);
    await casos.crear.ejecutar(soporte, nueva());
    await expect(casos.deFabrica.ejecutar(soporte, { clave: 'mi_base', motivo: 'x' })).rejects.toThrow(
      PlantillaSinVersionDeFabrica,
    );
    await casos.estado.ejecutar(soporte, { clave: 'cheque_suelto', activa: false, motivo: 'Se retira' });
    await expect(casos.deFabrica.ejecutar(soporte, { clave: 'cheque_suelto', motivo: 'x' })).rejects.toThrow(
      PlantillaDeChequeInactiva,
    );
  });
});

describe('consultas y prueba', () => {
  it('lista las bases con su uso (cero si nadie las usa) y la historia con el uso de cada versión', async () => {
    plantillas.usos = [
      {
        clave: 'cheque_suelto',
        numero: 1,
        cuentas: 2,
        formatos: 3,
        chequeras: 1,
        formatosProbados: 1,
        chequerasProbadas: 0,
      },
    ];
    await casos.publicar.ejecutar(soporte, publicacion({ clave: 'cheque_suelto' }));

    const lista = await casos.listar.ejecutar(soporte);
    const historia = await casos.versiones.ejecutar(soporte, 'cheque_suelto');

    expect(lista).toHaveLength(4);
    expect(lista.find((p) => p.clave === 'cheque_suelto')).toMatchObject({
      ultima: { numero: 2 },
      uso: { cuentas: 2, formatos: 3, chequeras: 1 },
    });
    expect(historia.map((v) => [v.numero, v.uso.cuentas])).toEqual([
      [2, 0],
      [1, 2],
    ]);
    expect(historia[0]).not.toHaveProperty('formato');
    await expect(casos.versiones.ejecutar(soporte, 'no_hay')).rejects.toThrow(RecursoNoEncontrado);
  });

  it('trae una versión con su formato y arma su hoja de prueba; una que no existe no se encuentra', async () => {
    const version = await casos.version.ejecutar(soporte, { clave: 'cheque_suelto', numero: 1 });
    const hoja = await casos.prueba.ejecutar(soporte, { clave: 'cheque_suelto', numero: 1 });

    expect(version.formato).toEqual(plantillaDeFabrica('cheque_suelto').formato);
    expect(hoja.probado).toBe(false);
    expect(hoja.cheque.campos.length).toBeGreaterThan(0);
    await expect(casos.version.ejecutar(soporte, { clave: 'cheque_suelto', numero: 9 })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(casos.prueba.ejecutar(soporte, { clave: 'cheque_suelto', numero: 9 })).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });
});
