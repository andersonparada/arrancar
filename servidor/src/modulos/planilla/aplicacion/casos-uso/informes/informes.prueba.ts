import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { EmbargosSinPermiso } from '../../../dominio/errores-de-descuento.js';
import { InformeInvalido, InformeYaAnulado } from '../../../dominio/embargos/errores-de-informe.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { RepositorioDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { InformeAlJuzgado, RepositorioDeInformes } from '../../puertos/puertos-de-informes.js';
import { AnotarAcuse } from './anotar-acuse.js';
import { AnularInforme } from './anular-informe.js';
import type { DependenciasDeInformes } from './dependencias-de-informes.js';
import { RegistrarInforme } from './registrar-informe.js';

class InformesEnMemoria implements RepositorioDeInformes {
  readonly guardados = new Map<string, InformeAlJuzgado>();

  async agregar(informe: InformeAlJuzgado) {
    this.guardados.set(informe.id, informe);
  }

  async bloquear(id: string) {
    return this.guardados.get(id) ?? null;
  }

  async deLaOrden() {
    return [...this.guardados.values()];
  }

  async anotarAcuse(id: string, acuse: string) {
    this.guardados.set(id, { ...this.guardados.get(id)!, acuse });
  }

  async anular(id: string, { fecha, motivo }: { fecha: string; motivo: string }) {
    const antes = this.guardados.get(id)!;
    this.guardados.set(id, { ...antes, estado: 'anulado', fechaDeAnulacion: fecha, motivoDeAnulacion: motivo });
  }

  async estaEnLaPlanilla(_descuentoId: string, planillaId: string) {
    return planillaId === 'su-planilla';
  }
}

const embargo = {
  buscar: async () => ({
    instantanea: () => ({
      empresaId: { valor: 'empresa' },
      clase: 'embargo_comun',
      localidadId: 'localidad',
      grupoDePagoId: 'grupo',
    }),
  }),
} as unknown as RepositorioDeDescuentos;

const ORDEN = '11111111-1111-4111-8111-111111111111';
const vista = { verEmbargos: true, verMontos: false } as VistaDeDescuentos;
const operador = operadorDePrueba();
const solicitud = {
  planillaId: null,
  asunto: 'disputa' as const,
  fecha: '2026-09-20',
  medio: 'en_persona' as const,
  acuse: null,
  notas: '  ',
};

let informes: InformesEnMemoria;
let auditoria: AuditoriaEnMemoria;
let dependencias: DependenciasDeInformes;

beforeEach(() => {
  informes = new InformesEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  dependencias = { unidadDeTrabajo, auditoria, reloj: new RelojFijo(), descuentos: embargo, informes };
});

const registrar = (cambios: Partial<typeof solicitud> | { planillaId: string } = {}) =>
  new RegistrarInforme(dependencias).ejecutar(operador, {
    descuentoId: ORDEN,
    solicitud: { ...solicitud, ...cambios },
    vista,
  });

describe('informes al juzgado', () => {
  it('registra la constancia, avisa que falta el acuse y lo deja en la auditoría', async () => {
    const informe = await registrar();

    expect(informe).toMatchObject({ estado: 'vigente', notas: null, avisos: [{ codigo: 'informe_sin_acuse' }] });
    expect(auditoria.acciones()).toEqual(['planilla.descuentos:crear']);
  });

  it('rechaza una fecha futura y una planilla que no lleva la orden', async () => {
    await expect(registrar({ fecha: '2026-10-01' })).rejects.toBeInstanceOf(InformeInvalido);
    await expect(registrar({ planillaId: 'otra' })).rejects.toBeInstanceOf(InformeInvalido);
    expect((await registrar({ planillaId: 'su-planilla' })).planillaId).toBe('su-planilla');
  });

  it('sin ver embargos no se registra', () => {
    const sinPermiso = { ...vista, verEmbargos: false };

    expect(() =>
      new RegistrarInforme(dependencias).ejecutar(operador, { descuentoId: ORDEN, solicitud, vista: sinPermiso }),
    ).toThrow(EmbargosSinPermiso);
  });

  it('el acuse se anota después y quita el aviso', async () => {
    const { id } = await registrar();

    const informe = await new AnotarAcuse(dependencias).ejecutar(operador, {
      informeId: id,
      acuse: ' Sello 15 ',
      vista,
    });

    expect(informe).toMatchObject({ acuse: 'Sello 15', avisos: [] });
    expect(auditoria.acciones()).toContain('planilla.descuentos:corregir');
  });

  it('se anula con motivo, una sola vez, y no se borra', async () => {
    const { id } = await registrar();
    const anular = () =>
      new AnularInforme(dependencias).ejecutar(operador, { informeId: id, motivo: 'Se anotó en otra orden', vista });

    await anular();

    expect(informes.guardados.get(id)).toMatchObject({ estado: 'anulado', fechaDeAnulacion: '2026-09-29' });
    await expect(anular()).rejects.toBeInstanceOf(InformeYaAnulado);
    expect(auditoria.acciones()).toContain('planilla.descuentos:anular');
  });
});
