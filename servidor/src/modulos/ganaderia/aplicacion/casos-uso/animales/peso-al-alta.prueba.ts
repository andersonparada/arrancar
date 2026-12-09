import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AnimalConHistoria } from '../../../dominio/errores-de-animales.js';
import { PesajeInvalido } from '../../../dominio/errores-de-pesajes.js';
import { Pesaje } from '../../../dominio/pesaje.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { dependenciasDeAnimalesEnMemoria } from '../../../pruebas/dobles-de-animales.js';
import { DarDeAltaAnimal } from './dar-de-alta-animal.js';
import { EliminarAnimal } from './eliminar-animal.js';

const operador = operadorDePrueba();

describe('el peso al alta', () => {
  it('crea el primer pesaje con la fecha del alta, y se va con el animal si se elimina', async () => {
    const { dependencias, repositorio, publicadorDeEventos, pesajes } = dependenciasDeAnimalesEnMemoria();
    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(
      operador,
      altaDePrueba('A-9', { pesoAlAltaKg: '350', metodoDelPesoAlAlta: 'bascula' }),
    );

    const [pesaje] = [...(await pesajes.delAnimal(alta.animal.id))];
    expect(pesaje).toMatchObject({ fecha: '2026-09-01', pesoKg: '350', metodo: 'bascula' });
    const evento = publicadorDeEventos.publicados.at(-1)!;
    expect(evento.nombre).toBe('ganaderia.animales_dados_de_alta');
    expect(evento.datos).toMatchObject({ animales: [expect.objectContaining({ pesoKg: '350' })] });
    await new EliminarAnimal(dependencias).ejecutar(operador, alta.animal.id);
    expect(repositorio.animales.has(alta.animal.id)).toBe(false);
  });

  it('sin método el peso al alta es estimado; con otro pesaje, el animal ya no se elimina', async () => {
    const { dependencias, pesajes } = dependenciasDeAnimalesEnMemoria();
    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(
      operador,
      altaDePrueba('A-8', { pesoAlAltaKg: '300' }),
    );
    expect((await pesajes.delAnimal(alta.animal.id))[0]?.metodo).toBe('estimado');
    await pesajes.agregar(
      Pesaje.registrar(Identificador.desde(operador.empresaId), alta.animal.id, {
        fecha: '2026-10-01',
        pesoKg: '320',
        metodo: 'bascula',
        condicionCorporal: null,
        jornadaId: null,
        claveDeCaptura: null,
      }),
    );

    await expect(new EliminarAnimal(dependencias).ejecutar(operador, alta.animal.id)).rejects.toThrow(
      AnimalConHistoria,
    );
  });
});

describe('un peso al alta inválido', () => {
  it('deshace el alta completa', async () => {
    const { dependencias } = dependenciasDeAnimalesEnMemoria();

    await expect(
      new DarDeAltaAnimal(dependencias).ejecutar(operador, altaDePrueba('A-7', { pesoAlAltaKg: '0' })),
    ).rejects.toThrow(PesajeInvalido);
  });
});
