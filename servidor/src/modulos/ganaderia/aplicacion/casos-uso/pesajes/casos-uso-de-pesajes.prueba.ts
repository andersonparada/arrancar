import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { PesajeInvalido } from '../../../dominio/errores-de-pesajes.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { Jornada, JornadaCerrada, JornadaInvalida } from '../../../dominio/jornada.js';
import { EventoFueraDeLaVida } from '../../../dominio/vida-del-animal.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { dependenciasDeAnimalesEnMemoria } from '../../../pruebas/dobles-de-animales.js';
import type { SolicitudDePesaje } from '../../dto/pesaje.dto.js';
import { ClaveDeCapturaReutilizada, PesajeYaRegistrado } from '../../errores-de-pesajes.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';
import { DarDeAltaAnimal } from '../animales/dar-de-alta-animal.js';
import { HistorialDePesosDelAnimal } from './consultar-pesajes.js';
import type { DependenciasDePesajes } from './dependencias-de-pesajes.js';
import { EditarPesaje } from './editar-pesaje.js';
import { EliminarPesaje } from './eliminar-pesaje.js';
import { RegistrarPesaje } from './registrar-pesaje.js';
import { RegistrarPesajes } from './registrar-pesajes.js';

const operador = operadorDePrueba();

const JORNADA_ABIERTA = Identificador.nuevo<'Jornada'>().valor;
const JORNADA_CERRADA = Identificador.nuevo<'Jornada'>().valor;
const JORNADA_DE_OTRA_FINCA = Identificador.nuevo<'Jornada'>().valor;

/** Tres jornadas de prueba: una abierta, una cerrada y una de otra finca. */
function jornadasDePrueba(): RepositorioJornadas {
  const abrir = (id: string, localidadId: string, cerrada: boolean) =>
    Jornada.reconstruir({
      id: Identificador.desde(id),
      empresaId: Identificador.desde(operador.empresaId),
      fecha: '2026-11-01',
      localidadId,
      loteId: null,
      actividad: 'pesaje',
      responsable: 'Don Pedro',
      observaciones: null,
      cerrada,
    });
  const todas = [
    abrir(JORNADA_ABIERTA, 'finca', false),
    abrir(JORNADA_CERRADA, 'finca', true),
    abrir(JORNADA_DE_OTRA_FINCA, 'otra-finca', false),
  ];
  return {
    buscar: async (id) => todas.find((j) => j.id.valor === id.valor) ?? null,
    agregar: async () => {},
    guardar: async () => {},
    eliminar: async () => {},
  };
}

async function escenario() {
  const base = dependenciasDeAnimalesEnMemoria();
  const alta = new DarDeAltaAnimal(base.dependencias);
  const vaca = (await alta.ejecutar(operador, altaDePrueba('A-1'))).animal.id;
  const otra = (await alta.ejecutar(operador, altaDePrueba('A-2'))).animal.id;
  const pesajes = base.pesajes;
  pesajes.registradoPor = operador.usuarioId;
  const auditoria = new AuditoriaEnMemoria();
  const dependencias: DependenciasDePesajes = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: pesajes,
    consultas: pesajes,
    animales: base.repositorio,
    jornadas: jornadasDePrueba(),
    auditoria,
    reloj: new RelojFijo('2026-12-01'),
  };
  return {
    vaca,
    otra,
    pesajes,
    auditoria,
    base,
    registrar: new RegistrarPesaje(dependencias),
    registrarEnSerie: new RegistrarPesajes(dependencias),
    editar: new EditarPesaje(dependencias),
    eliminar: new EliminarPesaje(dependencias),
    historial: new HistorialDePesosDelAnimal(dependencias),
  };
}

const solicitud = (animalId: string, cambios: Partial<SolicitudDePesaje> = {}): SolicitudDePesaje => ({
  animalId,
  fecha: '2026-11-01',
  pesoKg: '412.50',
  metodo: 'bascula',
  condicionCorporal: '3.5',
  jornadaId: null,
  claveDeCaptura: null,
  ...cambios,
});

let e: Awaited<ReturnType<typeof escenario>>;

beforeEach(async () => {
  e = await escenario();
});

describe('registrar un pesaje', () => {
  it('guarda el pesaje del animal', async () => {
    const { pesaje, repetido } = await e.registrar.ejecutar(operador, solicitud(e.vaca));

    expect(repetido).toBe(false);
    expect(pesaje).toMatchObject({ animalId: e.vaca, fecha: '2026-11-01', pesoKg: '412.50', metodo: 'bascula' });
    expect(e.pesajes.cantidad).toBe(1);
  });

  it('un solo pesaje por animal y día', async () => {
    await e.registrar.ejecutar(operador, solicitud(e.vaca));

    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { pesoKg: '413' }))).rejects.toThrow(
      PesajeYaRegistrado,
    );
  });

  it('rechaza un animal que no se ve, el peso inválido, la fecha futura y lo anterior al alta', async () => {
    await expect(e.registrar.ejecutar(operador, solicitud(Identificador.nuevo().valor))).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { pesoKg: '0' }))).rejects.toThrow(PesajeInvalido);
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { fecha: '2026-12-02' }))).rejects.toThrow(
      FechaFutura,
    );
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { fecha: '2026-08-31' }))).rejects.toThrow(
      EventoFueraDeLaVida,
    );
  });
});

describe('la clave de captura', () => {
  const clave = crypto.randomUUID();

  it('el reintento con la misma clave y el mismo contenido devuelve lo ya creado', async () => {
    const primero = await e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave }));
    const segundo = await e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave, pesoKg: '412.5' }));

    expect(segundo.repetido).toBe(true);
    expect(segundo.pesaje.id).toBe(primero.pesaje.id);
    expect(e.pesajes.cantidad).toBe(1);
  });

  it('la misma clave con otro peso, otro animal u otro operador es un conflicto', async () => {
    await e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave }));

    await expect(
      e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave, pesoKg: '500' })),
    ).rejects.toThrow(ClaveDeCapturaReutilizada);
    await expect(e.registrar.ejecutar(operador, solicitud(e.otra, { claveDeCaptura: clave }))).rejects.toThrow(
      ClaveDeCapturaReutilizada,
    );
    const otroOperador = { ...operador, usuarioId: crypto.randomUUID() };
    await expect(e.registrar.ejecutar(otroOperador, solicitud(e.vaca, { claveDeCaptura: clave }))).rejects.toThrow(
      ClaveDeCapturaReutilizada,
    );
  });
});

describe('las jornadas', () => {
  it('registra dentro de una jornada abierta de la finca del animal', async () => {
    const { pesaje } = await e.registrar.ejecutar(operador, solicitud(e.vaca, { jornadaId: JORNADA_ABIERTA }));

    expect(pesaje.jornadaId).toBe(JORNADA_ABIERTA);
  });

  it('rechaza una jornada cerrada, de otra finca o que no se ve', async () => {
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { jornadaId: JORNADA_CERRADA }))).rejects.toThrow(
      JornadaCerrada,
    );
    await expect(
      e.registrar.ejecutar(operador, solicitud(e.vaca, { jornadaId: JORNADA_DE_OTRA_FINCA })),
    ).rejects.toThrow(JornadaInvalida);
    await expect(
      e.registrar.ejecutar(operador, solicitud(e.vaca, { jornadaId: Identificador.nuevo().valor })),
    ).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('registrar en serie', () => {
  it('guarda toda la serie en una transacción', async () => {
    const resultado = await e.registrarEnSerie.ejecutar(operador, {
      jornadaId: JORNADA_ABIERTA,
      pesajes: [solicitud(e.vaca), solicitud(e.otra, { pesoKg: '380' })],
    });

    expect(resultado.map((r) => r.pesaje.pesoKg)).toEqual(['412.50', '380']);
    expect(e.pesajes.cantidad).toBe(2);
  });

  it('reenviar la serie completa no duplica y dice cuál fila falló', async () => {
    const claves = [crypto.randomUUID(), crypto.randomUUID()];
    const serie = {
      jornadaId: null,
      pesajes: [solicitud(e.vaca, { claveDeCaptura: claves[0]! }), solicitud(e.otra, { claveDeCaptura: claves[1]! })],
    };
    await e.registrarEnSerie.ejecutar(operador, serie);

    const reenviada = await e.registrarEnSerie.ejecutar(operador, serie);

    expect(reenviada.every((r) => r.repetido)).toBe(true);
    expect(e.pesajes.cantidad).toBe(2);
    await expect(
      e.registrarEnSerie.ejecutar(operador, {
        jornadaId: null,
        pesajes: [solicitud(e.vaca, { fecha: '2026-11-02' }), solicitud(e.otra, { pesoKg: '-1' })],
      }),
    ).rejects.toThrow(/Pesaje 2 de la serie/);
  });
});

describe('corregir y eliminar', () => {
  it('corrige el pesaje y deja en la auditoría cómo estaba', async () => {
    const { pesaje } = await e.registrar.ejecutar(operador, solicitud(e.vaca));

    const corregido = await e.editar.ejecutar(operador, pesaje.id, {
      fecha: '2026-11-02',
      pesoKg: '420',
      metodo: 'cinta',
      condicionCorporal: null,
    });

    expect(corregido).toMatchObject({ fecha: '2026-11-02', pesoKg: '420', metodo: 'cinta' });
    expect(e.auditoria.acciones()).toEqual(['ganaderia.pesajes:corregir']);
  });

  it('no corrige sin cambios ni hacia una fecha anterior al alta', async () => {
    const { pesaje } = await e.registrar.ejecutar(operador, solicitud(e.vaca));

    await expect(
      e.editar.ejecutar(operador, pesaje.id, {
        fecha: '2026-11-01',
        pesoKg: '412.5',
        metodo: 'bascula',
        condicionCorporal: '3.5',
      }),
    ).rejects.toThrow(CambioSinEfecto);
    await expect(
      e.editar.ejecutar(operador, pesaje.id, {
        fecha: '2026-08-01',
        pesoKg: '412.5',
        metodo: 'bascula',
        condicionCorporal: null,
      }),
    ).rejects.toThrow(EventoFueraDeLaVida);
  });

  it('eliminar deja la auditoría con el pesaje', async () => {
    const { pesaje } = await e.registrar.ejecutar(operador, solicitud(e.vaca));

    await e.eliminar.ejecutar(operador, pesaje.id);

    expect(e.pesajes.cantidad).toBe(0);
    expect(e.auditoria.acciones()).toEqual(['ganaderia.pesajes:eliminar']);
    await expect(e.eliminar.ejecutar(operador, pesaje.id)).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('el historial de pesos', () => {
  it('trae la ganancia de cada pesaje y la reciente, ignorando lo que está a menos de 7 días', async () => {
    for (const [fecha, pesoKg] of [
      ['2026-10-01', '300'],
      ['2026-10-11', '310'],
      ['2026-10-13', '312'],
    ] as const)
      await e.registrar.ejecutar(operador, solicitud(e.vaca, { fecha, pesoKg }));

    const historial = await e.historial.ejecutar(operador, e.vaca);

    expect(historial.pesajes.map((p) => p.gananciaDiariaKg)).toEqual([null, 1, null]);
    expect(historial.gananciaRecienteKg).toBe(1);
  });
});
