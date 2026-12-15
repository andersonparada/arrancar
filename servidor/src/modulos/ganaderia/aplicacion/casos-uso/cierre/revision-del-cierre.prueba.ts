import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { PeriodoCerradoEnGanaderia } from '../../../dominio/errores-de-cierre.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { dependenciasDeAnimalesEnMemoria } from '../../../pruebas/dobles-de-animales.js';
import { dependenciasDeTrasladosEnMemoria } from '../../../pruebas/dobles-de-traslados.js';
import { escenario as escenarioDeLeche, solicitudDeOrdeno } from '../../../pruebas/escenario-de-leche.js';
import { escenario as escenarioDeReproduccion, parto } from '../../../pruebas/escenario-de-reproduccion.js';
import type { CierresDeGanaderia } from '../../puertos/cierres-de-ganaderia.js';
import type { SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import { DarDeAltaAnimal } from '../animales/dar-de-alta-animal.js';
import { EditarAnimal } from '../animales/editar-animal.js';
import { EliminarAnimal } from '../animales/eliminar-animal.js';
import { ReclasificarAnimal } from '../animales/reclasificar-animal.js';
import { AnularTraslado } from '../traslados/anular-traslado.js';
import { Trasladar } from '../traslados/trasladar.js';

const operador = operadorDePrueba();

const cerrarHasta = (cierres: CierresDeGanaderia, fecha: string) =>
  cierres.agregar({ accion: 'cerrar', cerradoHasta: fecha, motivo: null });

describe('el cierre en los animales', () => {
  it('rechaza altas, reclasificaciones, ediciones y eliminaciones dentro del cierre y deja pasar las posteriores', async () => {
    const { dependencias, cierres } = dependenciasDeAnimalesEnMemoria();
    const alta = new DarDeAltaAnimal(dependencias);
    const antiguo = await alta.ejecutar(operador, altaDePrueba('A-1', { fechaDeAlta: '2026-05-01' }));
    await cerrarHasta(cierres, '2026-06-30');

    await expect(alta.ejecutar(operador, altaDePrueba('A-2', { fechaDeAlta: '2026-06-30' }))).rejects.toThrow(
      PeriodoCerradoEnGanaderia,
    );
    await expect(
      new ReclasificarAnimal(dependencias).ejecutar(operador, {
        animalId: antiguo.animal.id,
        solicitud: { categoria: 'vaca', proposito: 'leche', fecha: '2026-06-15', motivo: 'manual' },
      }),
    ).rejects.toThrow(PeriodoCerradoEnGanaderia);
    await expect(
      new EditarAnimal(dependencias).ejecutar(operador, {
        animalId: antiguo.animal.id,
        solicitud: { ...altaDePrueba('A-1', { fechaDeAlta: '2026-05-01', castrado: true }), categoria: null },
      }),
    ).rejects.toThrow(PeriodoCerradoEnGanaderia);
    await expect(new EliminarAnimal(dependencias).ejecutar(operador, antiguo.animal.id)).rejects.toThrow(
      PeriodoCerradoEnGanaderia,
    );
    await expect(alta.ejecutar(operador, altaDePrueba('A-3', { fechaDeAlta: '2026-07-01' }))).resolves.toBeDefined();
  });

  it('editar datos que no fijan la categoría de un animal antiguo sí se puede', async () => {
    const { dependencias, cierres } = dependenciasDeAnimalesEnMemoria();
    const antiguo = await new DarDeAltaAnimal(dependencias).ejecutar(
      operador,
      altaDePrueba('A-1', { fechaDeAlta: '2026-05-01' }),
    );
    await cerrarHasta(cierres, '2026-06-30');

    await expect(
      new EditarAnimal(dependencias).ejecutar(operador, {
        animalId: antiguo.animal.id,
        solicitud: { ...altaDePrueba('A-1', { fechaDeAlta: '2026-05-01', nombre: 'Luna' }), categoria: null },
      }),
    ).resolves.toMatchObject({ nombre: 'Luna' });
  });
});

describe('el cierre en los traslados', () => {
  const solicitud = (cambios: Partial<SolicitudDeTraslado>): SolicitudDeTraslado => ({
    fecha: '2026-06-10',
    animalIds: ['a1'],
    loteId: null,
    localidadDeDestinoId: 'otra-finca',
    parcelaDeDestinoId: null,
    guiaDeMovilizacion: null,
    fechaDeLaGuia: null,
    transportista: null,
    placa: null,
    observaciones: null,
    ...cambios,
  });

  it('bloquea el traslado entre fincas dentro del cierre, pero no el interno', async () => {
    const { dependencias, hato, cierres } = dependenciasDeTrasladosEnMemoria();
    hato.poner({ id: 'a1', desdeEnUbicacion: '2026-01-01' });
    await cerrarHasta(cierres, '2026-06-30');
    const trasladar = new Trasladar(dependencias);

    await expect(trasladar.ejecutar(operador, solicitud({}))).rejects.toThrow(PeriodoCerradoEnGanaderia);
    const interno = solicitud({ localidadDeDestinoId: 'finca', parcelaDeDestinoId: 'p2' });
    await expect(trasladar.ejecutar(operador, interno)).resolves.toMatchObject({ traslado: { clase: 'interno' } });
  });

  it('no deja anular un traslado entre fincas que quedó dentro del cierre', async () => {
    const { dependencias, hato, cierres } = dependenciasDeTrasladosEnMemoria();
    hato.poner({ id: 'a1', desdeEnUbicacion: '2026-01-01' });
    const { traslado } = await new Trasladar(dependencias).ejecutar(operador, solicitud({}));
    await cerrarHasta(cierres, '2026-06-30');

    await expect(
      new AnularTraslado(dependencias).ejecutar(operador, {
        trasladoId: traslado.id,
        solicitud: { motivo: 'Se digitó mal' },
      }),
    ).rejects.toThrow(PeriodoCerradoEnGanaderia);
  });
});

describe('el cierre en los partos', () => {
  it('no registra un parto dentro del cierre ni anula uno que quedó cerrado', async () => {
    const e = await escenarioDeReproduccion();
    const { parto: registrado } = await e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-10' }));
    await cerrarHasta(e.cierres, '2026-09-30');

    await expect(e.parto.ejecutar(operador, parto(e.vaca, { fecha: '2026-09-20', crias: [] }))).rejects.toThrow(
      PeriodoCerradoEnGanaderia,
    );
    await expect(
      e.anular.ejecutar(operador, { partoId: registrado.id, solicitud: { motivo: 'Se capturó por error' } }),
    ).rejects.toThrow(PeriodoCerradoEnGanaderia);
  });
});

describe('el cierre en la leche', () => {
  it('no registra, corrige ni elimina ordeños dentro del cierre', async () => {
    const e = await escenarioDeLeche();
    const { ordeno } = await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ fecha: '2026-11-10' }));
    await cerrarHasta(e.cierres, '2026-11-15');

    await expect(
      e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ fecha: '2026-11-12', turno: 'tarde' })),
    ).rejects.toThrow(PeriodoCerradoEnGanaderia);
    await expect(
      e.corregirOrdeno.ejecutar(operador, { ordenoId: ordeno.id, solicitud: solicitudDeCorreccion('2026-11-20') }),
    ).rejects.toThrow(PeriodoCerradoEnGanaderia);
    await expect(
      e.corregirOrdeno.ejecutar(operador, { ordenoId: ordeno.id, solicitud: solicitudDeCorreccion('2026-11-10') }),
    ).rejects.toThrow(PeriodoCerradoEnGanaderia);
    await expect(e.eliminarOrdeno.ejecutar(operador, ordeno.id)).rejects.toThrow(PeriodoCerradoEnGanaderia);
    await expect(
      e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ fecha: '2026-11-16' })),
    ).resolves.toBeDefined();
  });
});

function solicitudDeCorreccion(fecha: string) {
  const { localidadId: _finca, claveDeCaptura: _clave, ...cambios } = solicitudDeOrdeno({ fecha });
  return cambios;
}

describe('sin cierre', () => {
  it('todo está abierto', async () => {
    const { dependencias } = dependenciasDeAnimalesEnMemoria();

    await expect(
      new DarDeAltaAnimal(dependencias).ejecutar(operador, altaDePrueba('A-1', { fechaDeAlta: '2023-01-01' })),
    ).resolves.toBeDefined();
  });
});
