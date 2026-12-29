import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { PresupuestoInvalido, PresupuestoNoEditable } from '../../../dominio/errores-de-presupuestos.js';
import { Rubro } from '../../../dominio/rubro.js';
import { PresupuestosEnMemoria } from '../../../pruebas/dobles-de-presupuestos.js';
import { RubrosEnMemoria } from '../../../pruebas/dobles-de-rubros.js';
import type { SolicitudDeLote, SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';
import { AprobarPresupuesto } from '../presupuestos/aprobar-presupuesto.js';
import { CrearPresupuesto } from '../presupuestos/crear-presupuesto.js';
import { GuardarRenglonesEnLote } from './guardar-renglones-en-lote.js';

const operador = operadorDePrueba();
let memoria: PresupuestosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let dependencias: ConstructorParameters<typeof GuardarRenglonesEnLote>[0];
let presupuestoId: string;
let rubroId: string;

beforeEach(async () => {
  const rubros = new RubrosEnMemoria();
  memoria = new PresupuestosEnMemoria(rubros);
  auditoria = new AuditoriaEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: memoria,
    renglones: memoria,
    consultas: memoria,
    auditoria,
    rubros,
  };
  const rubro = Rubro.crear(Identificador.desde(operador.empresaId), {
    ...{ nombre: 'Luz', grupo: null, orden: 1, mide: 'gasto', activo: true, mueveDinero: true, pagaIva: true },
  });
  await rubros.agregar(rubro);
  rubroId = rubro.id.valor;
  const datos = { nombre: 'Año', mesInicial: '2027-01-01', meses: 12 };
  presupuestoId = (await new CrearPresupuesto(dependencias).ejecutar(operador, datos)).id;
});

const renglon = (mes: string): SolicitudDeRenglon => ({
  ...{ rubroId, mes, descripcion: null, mesesParaPagar: 0 },
  ...{ cantidad: null, costoUnitario: null, monto: '500.00' },
});

const lote = (solicitud: SolicitudDeLote) =>
  new GuardarRenglonesEnLote(dependencias).ejecutar(operador, { presupuestoId, solicitud });

describe('renglones en lote', () => {
  it('agrega un renglón por cada mes y luego quita los que se le piden, con auditoría', async () => {
    const conDos = await lote({ agregar: [renglon('2027-01-01'), renglon('2027-02-01')], quitar: [] });
    const conUno = await lote({ agregar: [], quitar: [conDos.renglones[0]!.id] });

    expect(conDos.renglones).toHaveLength(2);
    expect(conUno.renglones).toHaveLength(1);
    expect(auditoria.entradas).toHaveLength(1);
  });

  it('si uno queda fuera de los meses no entra ninguno', async () => {
    const fuera = lote({ agregar: [renglon('2027-01-01'), renglon('2028-01-01')], quitar: [] });

    await expect(fuera).rejects.toThrow(PresupuestoInvalido);
    expect((await memoria.obtener(presupuestoId)).renglones).toHaveLength(0);
  });

  it('repetir el mismo envío no duplica, y la clave no sirve para otro', async () => {
    const solicitud = { agregar: [renglon('2027-01-01')], quitar: [], claveDeIdempotencia: 'una' };
    await lote(solicitud);
    const repetido = await lote(solicitud);

    expect(repetido.renglones).toHaveLength(1);
    await expect(lote({ ...solicitud, agregar: [renglon('2027-02-01')] })).rejects.toThrow('otros datos');
  });

  it('un aprobado no admite lotes', async () => {
    await lote({ agregar: [renglon('2027-01-01')], quitar: [] });
    const modulosActivos = { activosPara: async () => new Set<string>() };
    const aprobar = new AprobarPresupuesto({ ...dependencias, modulosActivos, ahora: () => new Date() });
    await aprobar.ejecutar(operador, { presupuestoId });

    await expect(lote({ agregar: [renglon('2027-02-01')], quitar: [] })).rejects.toThrow(PresupuestoNoEditable);
  });
});
