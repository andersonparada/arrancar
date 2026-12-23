import { beforeEach, describe, expect, it } from 'vitest';
import { escenarioDeLabores } from '../../../pruebas/dobles-de-labores.js';
import type { SolicitudDeForma, SolicitudDeLabor, SolicitudDePrecio } from '../../dto/labor.dto.js';
import { AgregarPrecioDeLabor } from '../precios-de-labor/agregar-precio.js';
import { AnularPrecioDeLabor } from '../precios-de-labor/anular-precio.js';
import { ListarPreciosQueNoAlcanzan } from '../precios-de-labor/listar-precios-que-no-alcanzan.js';
import { InactivarForma } from './cambiar-estado-de-forma.js';
import { ListarLabores } from './consultar-labores.js';
import { CrearForma } from './crear-forma.js';
import { CrearLabor } from './crear-labor.js';
import { EditarForma } from './editar-forma.js';

const operador = {
  empresaId: '00000000-0000-4000-8000-000000000001',
  usuarioId: '00000000-0000-4000-8000-000000000002',
  cuentaId: '00000000-0000-4000-8000-000000000003',
  esSuperacceso: false,
};
const vista = { verPrecios: true };
let mundo: ReturnType<typeof escenarioDeLabores>;

const labor = (cambios: Partial<SolicitudDeLabor> = {}): SolicitudDeLabor => ({
  nombre: 'Corte',
  destinoDelCosto: null,
  actividad: null,
  construccionOMejora: false,
  peligrosa: false,
  ...cambios,
});

const forma = (cambios: Partial<SolicitudDeForma> = {}): SolicitudDeForma => ({
  variante: null,
  forma: 'destajo',
  unidad: 'caja',
  medida: null,
  usaJornalDeLaPersona: null,
  seSumaAlDia: false,
  cantidadPropuesta: 'por_persona',
  m2PorUnidad: null,
  conceptoId: null,
  predeterminada: false,
  ...cambios,
});

async function conForma(cambios: Partial<SolicitudDeForma> = {}) {
  const creada = await new CrearLabor(mundo.dependencias).ejecutar(operador, labor(), vista);
  const conFormas = await new CrearForma(mundo.dependencias).ejecutar(operador, {
    laborId: creada.id,
    solicitud: forma(cambios),
    vista,
  });
  return { laborId: creada.id, formaId: conFormas.formas[0]!.id };
}

const precio = (formaDeLaborId: string, cambios: Partial<SolicitudDePrecio> = {}): SolicitudDePrecio => ({
  formaDeLaborId,
  localidadId: null,
  precio: '12',
  vigenteDesde: '2027-01-01',
  motivo: null,
  acuerdoFirmadoEn: null,
  ...cambios,
});

const agregar = (solicitud: SolicitudDePrecio) =>
  new AgregarPrecioDeLabor(mundo.dependencias).ejecutar(operador, solicitud, vista);

beforeEach(() => {
  mundo = escenarioDeLabores();
});

describe('formas de pago', () => {
  it('la primera queda propuesta, con el concepto de ley de su forma y sin jornal a destajo', async () => {
    const { formaId } = await conForma();
    expect(mundo.labores.formas.get(formaId)!.instantanea()).toMatchObject({
      predeterminada: true,
      conceptoId: 'destajo',
      usaJornalDeLaPersona: false,
    });
  });

  it('sin Cultivos no se admite el trabajo común del campo ni la cantidad por área', async () => {
    const comun = labor({ destinoDelCosto: 'comun_del_campo' });
    await expect(new CrearLabor(mundo.dependencias).ejecutar(operador, comun, vista)).rejects.toThrow('destino');
    await expect(conForma({ m2PorUnidad: '437' })).rejects.toThrow('área');
  });

  it('usada en un día no cambia cómo se paga', async () => {
    const ids = await conForma();
    mundo.escenario.usadas.add(ids.formaId);
    const cambio = { ...ids, solicitud: forma({ unidad: 'quintal' }), vista };
    await expect(new EditarForma(mundo.dependencias).ejecutar(operador, cambio)).rejects.toThrow('ya se usó');
  });

  it('con precios no cambia de unidad, aunque nadie la haya usado', async () => {
    const ids = await conForma();
    await agregar(precio(ids.formaId));
    const cambio = { ...ids, solicitud: forma({ unidad: 'quintal' }), vista };
    await expect(new EditarForma(mundo.dependencias).ejecutar(operador, cambio)).rejects.toThrow('ya tiene precios');
  });
});

describe('precios', () => {
  it('al ponerlo deja la auditoría con el anterior y el nuevo, y dice cuánto hace falta', async () => {
    const { formaId } = await conForma();
    await agregar(precio(formaId, { precio: '10', vigenteDesde: '2026-12-23' }));
    const { avisos } = await agregar(precio(formaId));

    expect(avisos.map((aviso) => aviso.codigo)).toEqual(['unidades_para_el_minimo']);
    expect(mundo.auditoria.entradas.at(-1)).toMatchObject({
      recurso: 'planilla.precios-de-labor',
      accion: 'crear',
      anterior: { precioAnterior: '10', precioNuevo: '12', renglones: 0 },
    });
  });

  it('una rebaja sin acuerdo firmado se guarda y avisa', async () => {
    const { formaId } = await conForma();
    await agregar(precio(formaId, { precio: '12', vigenteDesde: '2026-12-23' }));
    const { avisos, precio: rebajado } = await agregar(precio(formaId, { precio: '11', motivo: 'bajó la fruta' }));

    expect(rebajado.motivo).toBe('bajó la fruta');
    expect(avisos.map((aviso) => aviso.codigo)).toContain('rebaja_sin_acuerdo_firmado');
  });

  it('una forma nueva más barata que la inactivada que sustituye también es rebaja', async () => {
    const vieja = await conForma({ variante: 'vieja' });
    await agregar(precio(vieja.formaId, { precio: '12', vigenteDesde: '2026-12-23' }));
    await new InactivarForma(mundo.dependencias).ejecutar(operador, { ...vieja, vista });
    const conNueva = await new CrearForma(mundo.dependencias).ejecutar(operador, {
      laborId: vieja.laborId,
      solicitud: forma({ variante: 'nueva' }),
      vista,
    });
    const nueva = conNueva.formas.find((f) => f.variante === 'nueva')!;

    await expect(agregar(precio(nueva.id, { precio: '11' }))).rejects.toThrow('motivo');
  });

  it('a la forma que paga el jornal no se le pone precio', async () => {
    const { formaId } = await conForma({ forma: 'dia', unidad: null });
    await expect(agregar(precio(formaId))).rejects.toThrow('jornal');
  });

  it('usado en un día no se anula', async () => {
    const { formaId } = await conForma();
    const { precio: puesto } = await agregar(precio(formaId));
    mundo.escenario.usadas.add(puesto.id);
    const anular = new AnularPrecioDeLabor(mundo.dependencias).ejecutar(
      operador,
      { precioId: puesto.id, motivo: 'mal escrito' },
      vista,
    );
    await expect(anular).rejects.toThrow('ya se usó');
  });

  it('sin permiso de ver precios, la lista los trae en nulo', async () => {
    const { formaId } = await conForma();
    await agregar(precio(formaId, { vigenteDesde: '2026-12-01' }));
    const [sinPermiso] = await new ListarLabores(mundo.dependencias).ejecutar(operador, { verPrecios: false });

    expect(sinPermiso!.formas[0]!.preciosVigentes).toMatchObject([{ precio: null, vigenteDesde: '2026-12-01' }]);
  });

  it('además del que rige, trae el siguiente precio ya cargado para después', async () => {
    const { formaId } = await conForma();
    await agregar(precio(formaId, { precio: '10', vigenteDesde: '2026-12-01' }));
    await agregar(precio(formaId, { precio: '12', vigenteDesde: '2099-01-01' }));
    await agregar(precio(formaId, { precio: '14', vigenteDesde: '2099-06-01' }));
    const [con] = await new ListarLabores(mundo.dependencias).ejecutar(operador, vista);
    const [sin] = await new ListarLabores(mundo.dependencias).ejecutar(operador, { verPrecios: false });

    expect(con!.formas[0]!.preciosVigentes).toMatchObject([{ precio: '10' }]);
    expect(con!.formas[0]!.preciosProximos).toMatchObject([{ precio: '12', vigenteDesde: '2099-01-01' }]);
    expect(sin!.formas[0]!.preciosProximos).toMatchObject([{ precio: null }]);
  });

  it('avisa los que se quedan cortos con el mínimo ya cargado para después', async () => {
    mundo.escenario.minimos = { hoy: '119.21', futuro: { desde: '2027-01-01', diario: '126.36' } };
    const { formaId } = await conForma({ forma: 'dia', unidad: null, usaJornalDeLaPersona: false });
    await agregar(precio(formaId, { precio: '120', vigenteDesde: '2026-12-01' }));

    const cortos = await new ListarPreciosQueNoAlcanzan(mundo.dependencias).ejecutar(operador);
    expect(cortos).toMatchObject([{ precio: '120', minimoDiario: '126.36', porHora: null, desde: '2027-01-01' }]);
  });

  it('un precio por hora corto trae lo que da en el día y el que haría falta', async () => {
    mundo.escenario.minimos = { hoy: '126.36' };
    const { formaId } = await conForma({ forma: 'hora', unidad: null, usaJornalDeLaPersona: false });
    await agregar(precio(formaId, { precio: '15', vigenteDesde: '2026-12-01' }));

    const cortos = await new ListarPreciosQueNoAlcanzan(mundo.dependencias).ejecutar(operador);
    expect(cortos).toMatchObject([{ porHora: { horas: 8, enElDia: '120.0000', haceFalta: '15.8000' } }]);
  });
});
