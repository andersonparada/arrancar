import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, type Component } from 'vue';
import { createPinia } from 'pinia';
import { renderToString } from 'vue/server-renderer';
import { diaGuardadoDePrueba } from '../../composables/dia/dia-guardado.soporte';
import { diaGuardadoEnEdicion } from '../../composables/dia/dia-guardado';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { tiraDeLaSemana } from '../../composables/dia/semana-del-dia';
import { CORTE, LIMPIA, pantallaDePrueba } from '../../composables/dia/pantalla-de-prueba.soporte';
import { porId } from '../../composables/dia/reglas-del-dia';
import { usarPantallaDelDia } from '../../composables/dia/usar-pantalla-del-dia';
import AsistenciaDelDia from './AsistenciaDelDia.vue';
import EncabezadoDelDia from './EncabezadoDelDia.vue';
import FilaDeAsistencia from './FilaDeAsistencia.vue';
import FormularioDelDia from './FormularioDelDia.vue';
import PersonasNuevasDelDia from './PersonasNuevasDelDia.vue';
import TarjetaDeLabor from './TarjetaDeLabor.vue';
import TiraDeLaSemana from './TiraDeLaSemana.vue';

const formas = porId([CORTE, LIMPIA]);
const pintar = (componente: Component, datos: Record<string, unknown>) =>
  renderToString(createSSRApp({ render: () => h(componente, datos) }));
const propuesta = () => edicion.diaPropuesto(pantallaDePrueba());

describe('las piezas de «El día de la cuadrilla»', () => {
  // Los selectores escuchan a la ventana al crearse.
  beforeAll(() => vi.stubGlobal('window', { addEventListener: () => undefined }));
  afterAll(() => vi.unstubAllGlobals());

  it('muestra quién vino con palabras de campo', async () => {
    const dia = propuesta();
    edicion.alternarMedioDiaParaTodos(dia);
    const html = await pintar(AsistenciaDelDia, { modelValue: dia, formas, fecha: '2027-01-12' });
    expect(html).toContain('¿Quién vino?');
    expect(html).toContain('¿Por qué fue medio día?');
    expect(html).toContain('ya tiene el día anotado');
    expect(html).not.toMatch(/novedad|borrador|siembra/i);
  });

  it('la labor abierta muestra la suma, una casilla por persona y ningún precio', async () => {
    const dia = propuesta();
    const html = await pintar(TarjetaDeLabor, { tarjeta: dia.tarjetas[0], dia, formas, abierta: true });
    expect(html).toContain('Corte · por caja');
    expect(html).toContain('falta cuántas cajas');
    expect(html).toContain('aria-label="caja de ana"');
    expect(html).toContain('Total del grupo');
    expect(html).not.toMatch(/Q\s?\d/);
  });

  it('no hay formulario que Intro pueda enviar desde «Agregar a alguien»: solo guarda el botón', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const app = createSSRApp({
      setup() {
        const pantalla = usarPantallaDelDia();
        pantalla.dia.value = propuesta();
        pantalla.pantalla.value = pantallaDePrueba();
        return () => h(FormularioDelDia, { pantalla });
      },
    });
    const html = await renderToString(app.use(createPinia()));
    expect(html).toContain('Agregar a alguien');
    expect(html).not.toContain('<form');
    expect(html).not.toContain('type="submit"');
  });

  it('la tarjeta dice «Trabajo general» solo donde se pudo elegir una siembra', async () => {
    const dia = propuesta();
    const tarjeta = { ...dia.tarjetas[0], dondeTexto: '' };
    const siembras = [{ cicloId: 'c', codigo: 'M', nombre: 'Maíz', cultivo: 'Maíz', texto: 'Maíz', parcelas: [] }];
    const conSiembra = porId([{ ...CORTE, enSiembra: true }]);
    const datos = { tarjeta, dia, siembras, abierta: false };
    expect(await pintar(TarjetaDeLabor, { ...datos, formas: conSiembra })).toContain('Trabajo general');
    expect(await pintar(TarjetaDeLabor, { ...datos, formas })).not.toContain('Trabajo general');
  });

  it('en un primer día lo dice y ofrece marcar a todos', async () => {
    const dia = propuesta();
    const html = await pintar(AsistenciaDelDia, { modelValue: dia, formas, fecha: '2027-01-12', primerDia: true });
    expect(html).toContain('Primer día de esta cuadrilla. Toque a quienes vinieron.');
    expect(html).toContain('Marcar a todos');
  });

  it('la causa sigue a la vista y marcada después de responderla', async () => {
    const dia = propuesta();
    edicion.alternarMedioDiaParaTodos(dia);
    dia.causaComun = 'lluvia';
    const html = await pintar(AsistenciaDelDia, { modelValue: dia, formas, fecha: '2027-01-12' });
    expect(html).toContain('¿Por qué fue medio día?');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Medio día · llovió');
  });

  it('tras «Se fue antes» en un día corto no se vuelve a preguntar el motivo, ni arriba ni en la fila', async () => {
    const horario = { modo: 'corto' as const, horas: '4.00', puedeResponder: true };
    const dia = edicion.diaPropuesto({ ...pantallaDePrueba(), horario });
    const ana = dia.personas[0]!;
    edicion.ponerUnasHoras(dia, ana);
    edicion.escribirUnasHoras(dia, ana, '2');
    ana.causa = 'acordado';

    const lista = await pintar(AsistenciaDelDia, { modelValue: dia, formas, fecha: '2027-01-16', horario });
    const causas = { acordado: 'Se fue antes', lluvia: 'Llovió' };
    const datos = { persona: ana, abierta: true, incompleta: true, causa: 'acordado', causas, porHora: false };
    const fila = await pintar(FilaDeAsistencia, datos);

    expect(lista).not.toContain('¿Por qué no fue el día entero?');
    expect(fila).toContain('Motivo: se fue antes.');
    expect(fila).toContain('Fue por otra cosa');
    expect(fila).not.toContain('¿Por qué no fue el día entero?');
  });

  it('bloqueado, no se puede cambiar de cuadrilla ni de fecha', async () => {
    const datos = { cuadrillas: [], cuadrillaId: null, fecha: '2027-01-12' };
    expect(await pintar(EncabezadoDelDia, { ...datos, bloqueado: true })).toMatch(/<fieldset[^>]* disabled/);
    expect(await pintar(EncabezadoDelDia, datos)).not.toMatch(/<fieldset[^>]* disabled/);
  });

  it('el encabezado se bloquea al guardar, no al cargar: la fecha se sigue escribiendo', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let vistos: boolean[] = [];
    const app = createSSRApp({
      setup() {
        const pantalla = usarPantallaDelDia();
        pantalla.cargando.value = true;
        const alCargar = pantalla.encabezadoBloqueado.value;
        pantalla.envio.guardando.value = true;
        vistos = [alCargar, pantalla.encabezadoBloqueado.value];
        return () => h('div');
      },
    });
    await renderToString(app.use(createPinia()));
    expect(vistos).toEqual([false, true]);
  });

  it('el rechazo del primer día de una persona nueva se ve en su casilla', async () => {
    const dia = propuesta();
    const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
    edicion.agregarNueva(dia, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });
    const html = await pintar(PersonasNuevasDelDia, {
      modelValue: dia,
      datos: { vigenteDesde: '2027-01-01' },
      fecha: '2027-01-12',
      errores: { 'personas.0.primerDia': 'Ese día no vale.' },
      departamentos: [],
      municipiosDe: () => [],
    });
    expect(html).toContain('Ese día no vale.');
  });

  const carlosConRechazo = async (errores: Record<string, string>) => {
    const dia = propuesta();
    const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
    edicion.agregarNueva(dia, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });
    return pintar(PersonasNuevasDelDia, {
      modelValue: dia,
      datos: { vigenteDesde: '2027-01-01' },
      fecha: '2027-01-12',
      errores,
      departamentos: [],
      municipiosDe: () => [],
    });
  };

  it('la ficha de la persona nueva lleva el nombre escrito', async () => {
    const html = await carlosConRechazo({});
    expect(html).toContain('Carlos');
    expect(html).not.toContain('Persona 1');
  });

  it('la primera casilla marcada de la ficha, a la que va el foco, es la del primer dato malo', async () => {
    const html = await carlosConRechazo({ 'personas.0.sexo': 'Elija el sexo.', 'personas.0.nit': 'NIT malo.' });
    // `querySelector` toma la primera marca del documento (`CASILLA_MALA`).
    const primera = html.search(/aria-invalid="true"|data-error-de-casilla/);
    expect(primera).toBeGreaterThan(html.indexOf('Apellidos'));
    expect(primera).toBeLessThan(html.indexOf('NIT (opcional)'));
  });

  it('quien ya está en una planilla sale con su período y sin poder tocarse', async () => {
    const dia = diaGuardadoEnEdicion({ ...pantallaDePrueba(), diaId: 'dia' }, diaGuardadoDePrueba());
    const html = await pintar(AsistenciaDelDia, { modelValue: dia, formas, fecha: '2027-01-12' });
    expect(html).toContain('En la planilla del');
    expect(html).toContain('disabled');
    expect(html).not.toContain('Nadie trabajó');
  });

  it('la tira de la semana se lee con lector de pantalla', async () => {
    const dias = tiraDeLaSemana(pantallaDePrueba(), new Set());
    const html = await pintar(TiraDeLaSemana, { dias });
    expect(html).toContain('aria-label="Sábado 9, completo"');
    expect(html).toContain('aria-current="date"');
  });
});
