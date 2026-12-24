import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { TarjetaGuardada } from '../../servicios/dias-de-cuadrilla.tipos';
import { diaGuardadoDePrueba } from './dia-guardado.soporte';
import { diaGuardadoEnEdicion } from './dia-guardado';
import * as edicion from './edicion-del-dia';
import { contenidoDelDia } from './envio-del-dia';
import { partesPosibles } from './partes-del-dia';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';

const EMPAQUE = { ...CORTE, formaDeLaborId: 'empaque', labor: 'Empaque' };
const SELECCION = { ...CORTE, formaDeLaborId: 'seleccion', labor: 'Selección' };
const formas = porId([CORTE, LIMPIA, RIEGO, EMPAQUE, SELECCION]);
const pantalla = { ...pantallaDePrueba(), diaId: 'dia' };

/** Una tarjeta guardada con «ana»: su parte y, si va por hora, sus horas. */
const conAna = (forma: typeof CORTE, parte: string, horas: string | null = null): TarjetaGuardada => ({
  formaDeLaborId: forma.formaDeLaborId,
  orden: 1,
  descripcion: forma.labor,
  dondeTexto: null,
  modoDeCantidad: forma.forma === 'destajo' ? 'por_persona' : null,
  totalDelGrupo: null,
  renglones: [{ persona: 'ana', parte, horas, cantidad: null, pendiente: false }],
});

function abrir(...tarjetas: TarjetaGuardada[]) {
  const ordenadas = tarjetas.map((t, i) => ({ ...t, orden: i + 1 }));
  const dia = diaGuardadoEnEdicion(pantalla, diaGuardadoDePrueba({ tarjetas: ordenadas }));
  const persona = dia.personas.find((p) => p.ref === 'ana')!;
  const partes = () => contenidoDelDia({ dia, formas }).tarjetas.map((t) => t.renglones[0]!.parte);
  const horas = (valor: string) => edicion.escribirEnRenglon(dia, dia.tarjetas[0]!.renglones[0]!, { horas: valor });
  return { dia, persona, partes, horas };
}

beforeEach(() => setActivePinia(createPinia()));

describe('las partes de un día que se corrige', () => {
  it('lo que repartió el servidor entre una labor por hora y una tarea no se reenvía como elegido', () => {
    const { partes, horas } = abrir(conAna(RIEGO, '0.5000', '4.00'), conAna(CORTE, '0.5000'));

    expect(partes()).toEqual([null, null]);
    horas('6');
    expect(partes()).toEqual([null, null]);
  });

  it('con dos tareas a medias, elegir «Un rato» en una deja a la otra tomar lo que queda', () => {
    const { dia, persona, partes } = abrir(conAna(CORTE, '0.5000'), conAna(EMPAQUE, '0.5000'));

    edicion.elegirParte(dia.tarjetas[0]!.renglones[0]!, 0.25);

    expect(partes()).toEqual(['0.25', null]);
    const otra = partesPosibles({ dia, persona, tarjeta: dia.tarjetas[1]!, formas });
    expect(otra.map((o) => o.texto)).toContain('Medio día');
  });

  it('tres tareas en tercios vuelven a ofrecer «Medio día»', () => {
    const { dia, persona, partes } = abrir(
      conAna(CORTE, '0.3333'),
      conAna(EMPAQUE, '0.3333'),
      conAna(SELECCION, '0.3334'),
    );

    expect(partes()).toEqual([null, null, null]);
    const primera = partesPosibles({ dia, persona, tarjeta: dia.tarjetas[0]!, formas });
    expect(primera.map((o) => o.texto)).toContain('Medio día');
  });

  it('lo que sí se eligió a mano se conserva, sin fijar la otra', () => {
    const { partes } = abrir(conAna(CORTE, '0.2500'), conAna(EMPAQUE, '0.7500'));

    expect(partes()).toEqual(['0.25', null]);
  });

  it('al cambiar las horas se olvida lo elegido; al escribir las mismas, no', () => {
    const { dia, partes, horas } = abrir(conAna(RIEGO, '0.5000', '4.00'), conAna(CORTE, '0.2500'));
    expect(partes()).toEqual([null, '0.25']);

    horas(dia.tarjetas[0]!.renglones[0]!.horas);
    expect(partes()).toEqual([null, '0.25']);
    horas('7');
    expect(partes()).toEqual([null, null]);
  });
});

/** Ana y Beto guardados con «Total del grupo»: 180 cajas, 90 cada uno. */
function conTotal() {
  const base = diaGuardadoDePrueba({
    personas: diaGuardadoDePrueba().personas.map((p) => ({ ...p, enPlanilla: null })),
  });
  const [corte] = base.tarjetas;
  const renglones = corte!.renglones.map((r) => ({ ...r, cantidad: '90.00' }));
  const tarjetas = [{ ...corte!, modoDeCantidad: 'total_del_grupo' as const, totalDelGrupo: '180.00', renglones }];
  const dia = diaGuardadoEnEdicion(pantalla, { ...base, tarjetas });
  const tarjeta = dia.tarjetas[0]!;
  return { dia, tarjeta, cantidades: () => tarjeta.renglones.map((r) => r.cantidad) };
}

describe('corregir un «Total del grupo»', () => {
  it('al pasar a «Cada uno lo suyo» conserva lo repartido; mientras es total no viaja', () => {
    const { dia, tarjeta, cantidades } = conTotal();
    expect(contenidoDelDia({ dia, formas }).tarjetas[0]!.renglones.map((r) => r.cantidad)).toEqual([null, null]);

    edicion.escribirEnTarjeta(tarjeta, { modo: 'por_persona' });

    expect(cantidades()).toEqual(['90.00', '90.00']);
  });

  it('si cambia el total o la gente, lo repartido ya no vale', () => {
    const otroTotal = conTotal();
    edicion.escribirEnTarjeta(otroTotal.tarjeta, { total: '190' });
    expect(otroTotal.cantidades()).toEqual(['', '']);

    const otraGente = conTotal();
    edicion.tocarEnTarjeta(otraGente.tarjeta, 'dora', otraGente.dia);
    expect(otraGente.cantidades()).toEqual(['', '', '']);

    const unoMenos = conTotal();
    edicion.sacarDelDia(
      unoMenos.dia,
      unoMenos.dia.personas.find((p) => p.ref === 'ana')!,
    );
    expect(unoMenos.cantidades()).toEqual(['']);
  });
});
