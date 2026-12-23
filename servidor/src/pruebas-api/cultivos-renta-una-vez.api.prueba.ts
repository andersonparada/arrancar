/**
 * CU-5de, pruebas 4 y 5: la renta en porcentaje sin cosecha es una sola en el ciclo (marca y único de la base); con
 * cosecha registrada las siguientes entran sin marca y rige el tope duro.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { Identificador } from '../modulos/core/compartido/dominio/identificador.js';
import { Asignacion } from '../modulos/cultivos/dominio/asignacion.js';
import {
  PorcentajeYaDevengadoEnElCiclo,
  RentaYaDevengada,
} from '../modulos/cultivos/dominio/errores-de-renta-en-especie.js';
import { RepositorioDeAsignacionesDrizzle } from '../modulos/cultivos/infraestructura/persistencia/repositorio-de-asignaciones.drizzle.js';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let maiz = '';
let bodegaId = '';
let contraparteId = '';

const propietario = () => propietarioDe(e);

const porcentaje = () =>
  cicloConContratoDe(e, contraparteId, {
    formaDeRenta: 'especie_porcentaje',
    periodicidad: 'por_cosecha',
    cantidadPorPeriodo: null,
    unidadDeEspecie: null,
    porcentajeDeCosecha: '20',
  });

const devengar = (contratoId: string, cicloId: string, cambios: Record<string, unknown> = {}) =>
  propietario().post(
    `${RUTA}/renta-en-especie`,
    cuerpoDeRentaDe(e, { contratoId, cicloId, articuloId: maiz }, cambios),
  );

const cortar = async (cicloId: string, fecha: string) => {
  const cosecha = await propietario().post('/api/cultivos/cosechas', {
    cicloId,
    fecha,
    bodegaId,
    renglones: [{ articuloId: maiz, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
};

const marcasDe = async (contratoId: string) =>
  (
    await comoPropietario<{ marca: boolean }>(
      'select una_vez_por_ciclo as marca from cultivos.asignaciones where contrato_id = $1 order by mes',
      [contratoId],
    )
  ).map(({ marca }) => marca);

/** La misma renta con otro número y el mes que se diga, escrita directo en la base. */
const copiarEnLaBase = (asignacionId: string, mes: string) =>
  comoPropietario(
    `insert into cultivos.asignaciones
       select (jsonb_populate_record(a, jsonb_build_object('id', gen_random_uuid(), 'numero', a.numero + 1000,
         'mes', $2::text))).*
         from cultivos.asignaciones a where a.id = $1`,
    [asignacionId, mes],
  );

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentaunavez');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  maiz = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId: maiz, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño del terreno, S. A.');
});

describe('la renta en porcentaje una vez por ciclo', () => {
  it('sin cosecha se guarda con la marca y la base no admite otra marcada en el ciclo', async () => {
    const { cicloId, contratoId } = await porcentaje();
    const primera = await devengar(contratoId, cicloId);

    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(await marcasDe(contratoId)).toEqual([true]);
    await expect(copiarEnLaBase(primera.cuerpo.id, '2026-06-01')).rejects.toThrow('asignaciones_una_vez_por_ciclo');
  });

  it('en tres cortes las siguientes entran sin marca y rige el tope duro', async () => {
    const { cicloId, contratoId } = await porcentaje();
    for (const [fecha, mes] of [
      ['2026-05-20', '2026-05-01'],
      ['2026-06-20', '2026-06-01'],
      ['2026-07-20', '2026-07-01'],
    ] as const) {
      await cortar(cicloId, fecha);
      const renta = await devengar(contratoId, cicloId, { mes });
      expect(renta.estado, JSON.stringify(renta.cuerpo)).toBe(201);
    }

    const pasada = await devengar(contratoId, cicloId, { mes: '2026-08-01', cantidad: '1' });

    expect(await marcasDe(contratoId)).toEqual([false, false, false]);
    expect(pasada.cuerpo.error?.codigo).toBe('renta_excede_la_cosecha');
  });

  it('varios cortes de un mes se devengan juntos', async () => {
    const { cicloId, contratoId } = await porcentaje();
    await cortar(cicloId, '2026-05-10');
    await cortar(cicloId, '2026-05-25');

    const juntos = await devengar(contratoId, cicloId, { cantidad: '20' });

    expect(juntos.estado, JSON.stringify(juntos.cuerpo)).toBe(201);
    expect(await marcasDe(contratoId)).toEqual([false]);
  });
});

describe('el repositorio sin el candado del contrato', () => {
  it('traduce los dos únicos a sus errores propios', async () => {
    const { cicloId, contratoId } = await porcentaje();
    const { cuerpo } = await devengar(contratoId, cicloId);
    const operador = await operadorDeLaCuenta(e.siembras.cuenta);
    const repositorio = new RepositorioDeAsignacionesDrizzle();
    const repetir = (cambios: { mes: string; unaVezPorCiclo: boolean }) =>
      dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, async () => {
        const original = (await repositorio.buscarBloqueando(Identificador.desde<'Asignacion'>(cuerpo.id)))!;
        const propiedades = original.instantanea();
        const copia = Asignacion.reconstruir({
          ...propiedades,
          id: Identificador.nuevo<'Asignacion'>(),
          numero: propiedades.numero + 1000,
          renta: { ...propiedades.renta!, ...cambios },
        });
        await repositorio.agregar(copia);
      });

    await expect(repetir({ mes: '2026-06-01', unaVezPorCiclo: true })).rejects.toBeInstanceOf(
      PorcentajeYaDevengadoEnElCiclo,
    );
    await expect(repetir({ mes: '2026-05-01', unaVezPorCiclo: false })).rejects.toBeInstanceOf(RentaYaDevengada);
  });
});
