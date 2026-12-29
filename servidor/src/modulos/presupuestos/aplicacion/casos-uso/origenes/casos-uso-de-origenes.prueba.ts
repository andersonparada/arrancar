import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { OrigenDeRubroInvalido } from '../../../dominio/origenes-de-rubro.js';
import { Rubro, type MedidaDeRubro } from '../../../dominio/rubro.js';
import {
  CatalogoDeOrigenesEnMemoria,
  ModulosDeLaCuentaDePrueba,
  OrigenesEnMemoria,
} from '../../../pruebas/dobles-de-origenes.js';
import { RubrosEnMemoria } from '../../../pruebas/dobles-de-rubros.js';
import { ConsultarOrigenes } from './consultar-origenes.js';
import { GuardarOrigenes } from './guardar-origenes.js';
import { ListarOrigenesDisponibles } from './listar-origenes-disponibles.js';

const operador = operadorDePrueba();
const combustible = { id: randomUUID(), nombre: 'Combustible' };
const abonos = { id: randomUUID(), codigo: '5.1.01', nombre: 'Abonos', tipo: 'resultados' };
const cuenta = { ...abonos, esDeDetalle: true, activo: true };

let rubros: RubrosEnMemoria;
let catalogo: CatalogoDeOrigenesEnMemoria;
let modulos: ModulosDeLaCuentaDePrueba;
let auditoria: AuditoriaEnMemoria;
let hayAprobados = false;
let dependencias: ConstructorParameters<typeof GuardarOrigenes>[0];

beforeEach(() => {
  rubros = new RubrosEnMemoria();
  catalogo = new CatalogoDeOrigenesEnMemoria();
  catalogo.cuentas = [cuenta];
  catalogo.conceptos = [combustible];
  modulos = new ModulosDeLaCuentaDePrueba();
  auditoria = new AuditoriaEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    rubros,
    origenes: new OrigenesEnMemoria(),
    catalogo,
    modulosActivos: modulos,
    presupuestos: { hayAprobados: async () => hayAprobados },
  };
  hayAprobados = false;
});

async function rubro(mide: MedidaDeRubro = 'gasto'): Promise<string> {
  const datos = { nombre: mide, grupo: null, orden: 1, mide, mueveDinero: true, pagaIva: true, activo: true };
  const nuevo = Rubro.crear(Identificador.desde(operador.empresaId), datos);
  await rubros.agregar(nuevo);
  return nuevo.id.valor;
}

const guardar = (rubroId: string, solicitud: { cuentaIds?: string[]; conceptoIds?: string[] }) =>
  new GuardarOrigenes(dependencias).ejecutar(operador, { rubroId, solicitud });

describe('orígenes de un rubro', () => {
  it('liga cuentas y conceptos y audita solo cuando cambian', async () => {
    const id = await rubro();
    const solicitud = { cuentaIds: [cuenta.id], conceptoIds: [combustible.id] };

    const guardado = await guardar(id, solicitud);
    await guardar(id, solicitud);

    expect(guardado).toEqual({
      cuentas: [{ id: cuenta.id, codigo: '5.1.01', nombre: 'Abonos' }],
      conceptos: [combustible],
    });
    expect(auditoria.acciones()).toEqual(['presupuestos.rubros:corregir']);
  });

  it('con un presupuesto aprobado pide el motivo', async () => {
    const id = await rubro();
    hayAprobados = true;

    await expect(guardar(id, { cuentaIds: [cuenta.id] })).rejects.toThrow('escriba el motivo');
  });

  it('un rubro de compras no admite cuentas', async () => {
    await expect(guardar(await rubro('compra'), { cuentaIds: [cuenta.id] })).rejects.toThrow(OrigenDeRubroInvalido);
  });

  it('no admite una cuenta que no existe', async () => {
    await expect(guardar(await rubro(), { cuentaIds: [randomUUID()] })).rejects.toThrow('no existe');
  });

  it('sin Contabilidad no la ofrece ni la nombra, y conserva lo que ya estaba', async () => {
    const id = await rubro();
    await guardar(id, { cuentaIds: [cuenta.id] });
    modulos.activos = ['libro-de-compras'];

    const disponibles = await new ListarOrigenesDisponibles(dependencias).ejecutar(operador);
    const guardado = await guardar(id, { conceptoIds: [combustible.id] });

    expect(disponibles.cuentas).toEqual([]);
    expect(guardado.cuentas).toEqual([]);
    await expect(guardar(id, { cuentaIds: [cuenta.id] })).rejects.toThrow('no está disponible');
    modulos.activos = ['contabilidad', 'libro-de-compras'];
    const vuelta = await new ConsultarOrigenes(dependencias).ejecutar(operador, id);
    expect(vuelta.cuentas).toHaveLength(1);
  });
});
