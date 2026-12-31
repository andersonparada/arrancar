import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { MAXIMO_DE_RENGLONES_POR_PRESUPUESTO } from '../../../dominio/presupuesto.js';
import { Rubro, type MedidaDeRubro } from '../../../dominio/rubro.js';
import { ModulosDeLaCuentaDePrueba } from '../../../pruebas/dobles-de-origenes.js';
import { PresupuestosEnMemoria } from '../../../pruebas/dobles-de-presupuestos.js';
import { RubrosEnMemoria } from '../../../pruebas/dobles-de-rubros.js';
import type { SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';
import { RegistrarCambio } from '../cambios/registrar-cambio.js';
import { ActualizarRenglon } from '../renglones/actualizar-renglon.js';
import { AgregarRenglon } from '../renglones/agregar-renglon.js';
import { EliminarRenglon } from '../renglones/eliminar-renglon.js';
import { ActualizarPresupuesto } from './actualizar-presupuesto.js';
import { AprobarPresupuesto } from './aprobar-presupuesto.js';
import { CambiarPrincipal } from './cambiar-principal.js';
import { CopiarPresupuesto } from './copiar-presupuesto.js';
import { CrearPresupuesto } from './crear-presupuesto.js';
import { EliminarPresupuesto } from './eliminar-presupuesto.js';

const operador = operadorDePrueba();
const datos = { nombre: 'Siembra', mesInicial: '2026-05-01', meses: 6 };

let rubros: RubrosEnMemoria;
let memoria: PresupuestosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let modulos: ModulosDeLaCuentaDePrueba;
let exigirMotivo: boolean;

const dependencias = () => ({
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  repositorio: memoria,
  renglones: memoria,
  consultas: memoria,
  auditoria,
  rubros,
  modulosActivos: modulos,
  ahora: () => new Date('2026-04-20T12:00:00Z'),
  exigirMotivo: async () => exigirMotivo,
});

beforeEach(() => {
  rubros = new RubrosEnMemoria();
  memoria = new PresupuestosEnMemoria(rubros);
  auditoria = new AuditoriaEnMemoria();
  modulos = new ModulosDeLaCuentaDePrueba(['libro-de-compras']);
  exigirMotivo = false;
});

async function rubro(mide: MedidaDeRubro = 'gasto', activo = true): Promise<string> {
  const nuevo = Rubro.crear(Identificador.desde(operador.empresaId), {
    ...{ nombre: mide, grupo: null, orden: 1, mide, activo, mueveDinero: true, pagaIva: true },
  });
  await rubros.agregar(nuevo);
  return nuevo.id.valor;
}

const renglon = (rubroId: string, cambios: Partial<SolicitudDeRenglon> = {}): SolicitudDeRenglon => ({
  ...{ rubroId, mes: '2026-06-01', descripcion: null, mesesParaPagar: 0 },
  ...{ cantidad: null, costoUnitario: null, monto: '1000.00' },
  ...cambios,
});

const crear = () => new CrearPresupuesto(dependencias()).ejecutar(operador, datos);
const agregar = (presupuestoId: string, solicitud: SolicitudDeRenglon) =>
  new AgregarRenglon(dependencias()).ejecutar(operador, { presupuestoId, solicitud });
const aprobar = (presupuestoId: string, esPrincipal?: boolean) =>
  new AprobarPresupuesto(dependencias()).ejecutar(operador, { presupuestoId, esPrincipal });

async function aprobado(): Promise<{ id: string; renglonId: string; rubroId: string }> {
  const rubroId = await rubro();
  const { id } = await crear();
  const { id: renglonId } = await agregar(id, renglon(rubroId));
  await aprobar(id);
  return { id, renglonId, rubroId };
}

describe('presupuestos', () => {
  it('no se aprueba sin renglones y al aprobar fija contra qué se compara', async () => {
    const { id } = await crear();
    await expect(aprobar(id)).rejects.toThrow('al menos un renglón');
    await agregar(id, renglon(await rubro()));

    const resultado = await aprobar(id);

    expect(resultado).toMatchObject({ estado: 'aprobado', fuenteDelReal: 'libro_de_compras', esPrincipal: true });
    expect(resultado.aprobadoEn).toBe('2026-04-20T12:00:00.000Z');
    expect(auditoria.acciones()).toEqual(['presupuestos.presupuestos:autorizar']);
  });

  it('aprobado no se cambia ni se elimina', async () => {
    const { id, renglonId, rubroId } = await aprobado();
    const actualizar = new ActualizarPresupuesto(dependencias());

    await expect(actualizar.ejecutar(operador, { presupuestoId: id, solicitud: datos })).rejects.toThrow('aprobado');
    await expect(agregar(id, renglon(rubroId))).rejects.toThrow('aprobado');
    await expect(
      new EliminarRenglon(dependencias()).ejecutar(operador, { presupuestoId: id, renglonId }),
    ).rejects.toThrow('aprobado');
    await expect(new EliminarPresupuesto(dependencias()).ejecutar(operador, id)).rejects.toThrow('aprobado');
  });

  it('un borrador no acorta sus meses dejando renglones fuera, y se elimina con auditoría', async () => {
    const { id } = await crear();
    await agregar(id, renglon(await rubro()));
    const actualizar = new ActualizarPresupuesto(dependencias());

    await expect(
      actualizar.ejecutar(operador, { presupuestoId: id, solicitud: { ...datos, meses: 1 } }),
    ).rejects.toThrow('fuera del presupuesto');
    await new EliminarPresupuesto(dependencias()).ejecutar(operador, id);
    expect(auditoria.acciones()).toEqual(['presupuestos.presupuestos:eliminar']);
  });

  it('no presupuesta un rubro inactivo', async () => {
    const { id } = await crear();

    await expect(agregar(id, renglon(await rubro('gasto', false)))).rejects.toThrow('inactivo');
  });

  it('el segundo sobre los mismos meses no queda como principal y cambiarlo pide motivo', async () => {
    await aprobado();
    const { id } = await crear();
    await agregar(id, renglon(await rubro()));
    expect((await aprobar(id)).esPrincipal).toBe(false);
    const cambiar = new CambiarPrincipal(dependencias());

    await expect(cambiar.ejecutar(operador, { presupuestoId: id, esPrincipal: true, motivo: null })).rejects.toThrow(
      'motivo',
    );
  });

  it('cambia con ampliaciones sin tocar lo original y exige motivo si la empresa lo pide', async () => {
    const { id, renglonId } = await aprobado();
    const cambios = new RegistrarCambio(dependencias());
    const solicitud = { clase: 'ampliacion' as const, renglonId, monto: '250.00', motivo: null };
    exigirMotivo = true;
    await expect(cambios.ejecutar(operador, { presupuestoId: id, solicitud })).rejects.toThrow('motivo');

    const resultado = await cambios.ejecutar(operador, {
      presupuestoId: id,
      solicitud: { ...solicitud, motivo: 'Subió el abono' },
    });

    expect(resultado.renglones[0]).toMatchObject({ monto: '1000.00', montoVigente: '1250.00' });
    expect(auditoria.acciones()).toContain('presupuestos.presupuestos:corregir');
  });

  it('un borrador no se amplía', async () => {
    const { id } = await crear();
    const { id: renglonId } = await agregar(id, renglon(await rubro()));
    const solicitud = { clase: 'ampliacion' as const, renglonId, monto: '1', motivo: null };

    await expect(
      new RegistrarCambio(dependencias()).ejecutar(operador, { presupuestoId: id, solicitud }),
    ).rejects.toThrow('aprobado');
  });

  it('copia lo vigente al año siguiente, con los meses corridos', async () => {
    const { id, renglonId } = await aprobado();
    const solicitud = { clase: 'reduccion' as const, renglonId, monto: '400', motivo: null };
    await new RegistrarCambio(dependencias()).ejecutar(operador, { presupuestoId: id, solicitud });

    const copia = await new CopiarPresupuesto(dependencias()).ejecutar(operador, {
      presupuestoId: id,
      solicitud: { nombre: 'Siembra 2027', mesInicial: '2027-05-01' },
    });

    expect(copia.omitidos).toBe(0);
    expect(copia.presupuesto).toMatchObject({ estado: 'borrador', meses: 6 });
    expect(copia.presupuesto.renglones).toMatchObject([{ mes: '2027-06-01', monto: '600.00' }]);
  });

  it('agregar, cambiar y quitar un renglón no leen todos los demás', async () => {
    const rubroId = await rubro();
    const { id } = await crear();
    const listas = [vi.spyOn(memoria, 'renglones'), vi.spyOn(memoria, 'dePresupuesto')];
    const { id: renglonId } = await agregar(id, renglon(rubroId));
    const ids = { presupuestoId: id, renglonId };
    await new ActualizarRenglon(dependencias()).ejecutar(operador, { ...ids, solicitud: renglon(rubroId) });
    await new EliminarRenglon(dependencias()).ejecutar(operador, ids);

    for (const lista of listas) expect(lista).not.toHaveBeenCalled();
  });

  it('ni agregar ni copiar pasan del tope de renglones', async () => {
    const rubroId = await rubro();
    const { id } = await crear();
    await agregar(id, renglon(rubroId));
    vi.spyOn(memoria, 'contar').mockResolvedValue(MAXIMO_DE_RENGLONES_POR_PRESUPUESTO);
    await expect(agregar(id, renglon(rubroId))).rejects.toThrow('hasta 5,000 renglones');

    const [uno] = await memoria.dePresupuesto(id);
    vi.spyOn(memoria, 'dePresupuesto').mockResolvedValue(Array(MAXIMO_DE_RENGLONES_POR_PRESUPUESTO + 1).fill(uno));
    const solicitud = { nombre: 'Copia', mesInicial: '2027-05-01' };

    await expect(
      new CopiarPresupuesto(dependencias()).ejecutar(operador, { presupuestoId: id, solicitud }),
    ).rejects.toThrow('hasta 5,000 renglones');
    expect(await memoria.listar()).toHaveLength(1);
  });
});
