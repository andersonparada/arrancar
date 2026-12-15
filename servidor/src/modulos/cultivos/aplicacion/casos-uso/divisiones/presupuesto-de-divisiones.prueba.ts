import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { RenglonDePresupuesto, type DatosDeRenglon } from '../../../dominio/renglon-de-presupuesto.js';
import {
  PARCELA_2,
  RUBRO_A,
  armarDivisiones,
  operadorDeDivisiones as operador,
  solicitudDeDivision,
} from '../../../pruebas/armar-divisiones.soporte.js';
import type { SolicitudDeDivision, VistaDeDivisiones } from '../../dto/division.dto.js';
import { AnularDivision } from './anular-division.js';
import { DividirCiclo } from './dividir-ciclo.js';

const TODO: VistaDeDivisiones = { verCostos: true, puedeEditarCiclos: true };
let a: ReturnType<typeof armarDivisiones>;

beforeEach(() => {
  a = armarDivisiones();
});

const renglon = (cambios: Partial<DatosDeRenglon> = {}) =>
  RenglonDePresupuesto.crear(
    { empresaId: Identificador.desde<'Empresa'>(operador.empresaId), cicloId: a.origen.id.valor, localidadId: 'l' },
    {
      rubroId: RUBRO_A,
      tipoDeLaborId: null,
      articuloId: null,
      concepto: 'Abono',
      mes: '2026-07-01',
      cantidad: null,
      unidad: null,
      costoUnitario: null,
      monto: '100.00',
      ...cambios,
    },
  );

const dividir = (cambios: Partial<SolicitudDeDivision> = {}, cicloId = a.origen.id.valor) =>
  new DividirCiclo(a.dependencias).ejecutar(operador, {
    cicloId,
    solicitud: solicitudDeDivision(cambios),
    vista: TODO,
  });

const anular = (divisionId: string) =>
  new AnularDivision(a.dependencias).ejecutar(operador, { divisionId, motivo: 'Me equivoqué', vista: TODO });

/** Los montos del presupuesto de un ciclo, en centavos, por mes. */
const montosDe = (cicloId: string) =>
  a.presupuestoDelOrigen
    .map((r) => r.instantanea())
    .filter((r) => r.cicloId === cicloId)
    .map((r) => [r.mes, r.montoCentavos]);

const total = (cicloId: string) => montosDe(cicloId).reduce((suma, [, monto]) => suma + (monto as number), 0);

describe('el presupuesto al dividir', () => {
  it('con la bandera, el nuevo recibe lo que se le rebajó al origen, de todos los meses: origen + nuevo = original', async () => {
    a.presupuestoDelOrigen.push(renglon({ mes: '2026-05-01' }), renglon({ mes: '2026-09-01', monto: '40.00' }));
    const division = await dividir({ copiarPresupuesto: true });

    expect(montosDe(a.origen.id.valor)).toEqual([
      ['2026-05-01', 7500],
      ['2026-09-01', 3000],
    ]);
    expect(montosDe(division.cicloNuevoId)).toEqual([
      ['2026-05-01', 2500],
      ['2026-09-01', 1000],
    ]);
    expect(total(a.origen.id.valor) + total(division.cicloNuevoId)).toBe(14000);
  });

  it('con la bandera apagada el origen igual se rebaja y el nuevo nace sin presupuesto', async () => {
    a.presupuestoDelOrigen.push(renglon());
    const division = await dividir({ copiarPresupuesto: false });

    expect(montosDe(a.origen.id.valor)).toEqual([['2026-07-01', 7500]]);
    expect(montosDe(division.cicloNuevoId)).toEqual([]);
    expect(a.divisiones.rebajas.get(division.id)![0]).toMatchObject({
      montoRebajadoCentavos: 2500,
      renglonNuevoId: null,
    });
  });

  it('con cantidad y costo unitario baja la cantidad del origen y recalcula el monto', async () => {
    a.presupuestoDelOrigen.push(renglon({ cantidad: '10', costoUnitario: '3', unidad: 'qq', monto: null }));
    await dividir({ copiarPresupuesto: true });

    expect(a.presupuestoDelOrigen[0]!.instantanea()).toMatchObject({ cantidad: '7.5000', montoCentavos: 2250 });
  });

  it('en cadena: una segunda división reparte lo que quedó en el origen y el total se conserva', async () => {
    a.presupuestoDelOrigen.push(renglon());
    const primera = await dividir({ copiarPresupuesto: true });
    const segunda = await dividir({ copiarPresupuesto: true, codigo: 'C3', nombre: 'Tercero' });

    expect(total(primera.cicloNuevoId)).toBe(2500);
    expect(total(segunda.cicloNuevoId)).toBe(2500);
    const ids = [a.origen.id.valor, primera.cicloNuevoId, segunda.cicloNuevoId];
    expect(ids.reduce((suma, id) => suma + total(id), 0)).toBe(10000);
  });

  it('deshacer devuelve al origen lo rebajado, aunque el renglón se haya editado', async () => {
    a.presupuestoDelOrigen.push(renglon());
    const division = await dividir({ copiarPresupuesto: true });
    const hoy = a.presupuestoDelOrigen.find((r) => r.instantanea().cicloId === a.origen.id.valor)!;
    hoy.cambiarDatos({ ...hoy.instantanea(), monto: '90.00' });

    await anular(division.id);

    expect(montosDe(a.origen.id.valor)).toEqual([['2026-07-01', 11500]]);
  });

  it('deshacer recrea el renglón que se borró', async () => {
    a.presupuestoDelOrigen.push(renglon({ monto: '0.01' }));
    const division = await dividir({
      parcelas: [{ parcelaId: PARCELA_2, cantidad: '1000', unidad: 'm2', varasPorLadoDeCuerda: null }],
    });
    expect(montosDe(a.origen.id.valor)).toEqual([]);

    await anular(division.id);

    expect(montosDe(a.origen.id.valor)).toEqual([['2026-07-01', 1]]);
  });

  it('la auditoría de dividir trae el presupuesto del origen como estaba', async () => {
    a.presupuestoDelOrigen.push(renglon());
    await dividir();
    const entrada = a.auditoria.entradas.find((e) => e.accion === 'dividir');
    expect((entrada!.anterior as { presupuesto: Array<{ montoCentavos: number }> }).presupuesto[0]!.montoCentavos).toBe(
      10000,
    );
  });
});
