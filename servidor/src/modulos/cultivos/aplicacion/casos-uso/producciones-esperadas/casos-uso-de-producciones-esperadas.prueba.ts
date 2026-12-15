import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import { ProduccionEsperadaInvalida } from '../../../dominio/errores-de-producciones-esperadas.js';
import { ProduccionesEsperadasEnMemoria } from '../../../pruebas/dobles-de-producciones-esperadas.js';
import { ReferenciasDeCosechasEnMemoria, productoDePrueba } from '../../../pruebas/dobles-de-cosechas.js';
import { CiclosCerradosEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import { FRIJOL, MAIZ, OTRO, cicloNuevo } from '../../../pruebas/escenario-de-cosechas.soporte.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import { AgregarProduccionEsperada } from './agregar-produccion-esperada.js';
import type { DependenciasDeProduccionesEsperadas } from './dependencias-de-producciones-esperadas.js';
import { GuardarProduccionesEsperadas } from './guardar-producciones-esperadas.js';
import { ListarProduccionesEsperadas } from './listar-producciones-esperadas.js';

const operador = operadorDePrueba();
const productos = [
  productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '200' }),
  productoDePrueba({ articuloId: FRIJOL, papel: 'coproducto', precioDeReferencia: '600', cuentaEnProduccion: false }),
  productoDePrueba({ articuloId: OTRO, papel: 'subproducto', precioDeReferencia: '10', cuentaEnProduccion: false }),
];

let auditoria: AuditoriaEnMemoria;
let guardar: GuardarProduccionesEsperadas;
let listar: ListarProduccionesEsperadas;
let agregar: AgregarProduccionEsperada;
let cicloId: string;

function armar(cerrado = false) {
  const ciclo = cicloNuevo();
  cicloId = ciclo.id.valor;
  const memoria = new ProduccionesEsperadasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias: DependenciasDeProduccionesEsperadas = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    ciclos: cerrado ? new CiclosCerradosEnMemoria(ciclo) : new CiclosEnMemoria([ciclo]),
    consultasDeCiclos: {
      obtener: async (id: string) => {
        if (id !== cicloId) throw new RecursoNoEncontrado('El ciclo');
        return {} as CicloDto;
      },
    } as DependenciasDeProduccionesEsperadas['consultasDeCiclos'],
    repositorio: memoria,
    consultas: memoria,
    referencias: new ReferenciasDeCosechasEnMemoria(productos),
  };
  guardar = new GuardarProduccionesEsperadas(dependencias);
  listar = new ListarProduccionesEsperadas(dependencias);
  agregar = new AgregarProduccionEsperada(guardar, listar);
}

const guardarLista = (producciones: Array<{ articuloId: string; cantidad: string }>) =>
  guardar.ejecutar(operador, { cicloId, solicitud: { producciones } });

beforeEach(() => armar());

describe('producción esperada por coproducto de un ciclo', () => {
  it('guarda la lista y se ve al listar', async () => {
    const guardadas = await guardarLista([{ articuloId: FRIJOL, cantidad: '20' }]);

    expect(await listar.ejecutar(operador, cicloId)).toEqual(guardadas);
    expect(guardadas[0]).toMatchObject({ articuloId: FRIJOL, cantidad: '20.0000' });
  });

  it('solo admite coproductos del cultivo: ni el principal ni un subproducto', async () => {
    await expect(guardarLista([{ articuloId: MAIZ, cantidad: '5' }])).rejects.toBeInstanceOf(
      ProduccionEsperadaInvalida,
    );
    await expect(guardarLista([{ articuloId: OTRO, cantidad: '5' }])).rejects.toBeInstanceOf(
      ProduccionEsperadaInvalida,
    );
  });

  it('la primera vez no deja rastro; corregir o quitar lo que ya había sí', async () => {
    await guardarLista([{ articuloId: FRIJOL, cantidad: '20' }]);
    expect(auditoria.entradas).toEqual([]);

    await guardarLista([{ articuloId: FRIJOL, cantidad: '25' }]);
    await guardarLista([]);

    expect(auditoria.entradas.map((entrada) => entrada.accion)).toEqual(['corregir', 'corregir']);
    expect(auditoria.entradas[0]).toMatchObject({ recurso: 'cultivos.ciclos', registroId: cicloId });
    expect(await listar.ejecutar(operador, cicloId)).toEqual([]);
  });

  it('guardar lo mismo no deja constancia', async () => {
    await guardarLista([{ articuloId: FRIJOL, cantidad: '20' }]);
    await guardarLista([{ articuloId: FRIJOL, cantidad: '20.0000' }]);

    expect(auditoria.entradas).toEqual([]);
  });

  it('un ciclo que no existe responde que no existe', async () => {
    await expect(
      guardar.ejecutar(operador, { cicloId: crypto.randomUUID(), solicitud: { producciones: [] } }),
    ).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('un ciclo cerrado no se edita', async () => {
    armar(true);

    await expect(guardarLista([{ articuloId: FRIJOL, cantidad: '20' }])).rejects.toBeInstanceOf(CicloNoAbierto);
  });

  it('el Excel suma o corrige cada fila entre las que el ciclo ya tiene', async () => {
    await agregar.ejecutar(operador, { cicloId, produccion: { articuloId: FRIJOL, cantidad: '20' } });
    const lista = await agregar.ejecutar(operador, { cicloId, produccion: { articuloId: FRIJOL, cantidad: '30' } });

    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ cantidad: '30.0000' });
  });
});
