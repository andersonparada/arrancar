import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaPorAsignar } from '../../servicios/asignaciones.api';
import type { CompraYaContada, OpcionesDeYaContado } from '../../servicios/compras-ya-contadas.api';
import {
  ayudaDelMonto,
  datosDeYaContado,
  edicionDeYaContado,
  faltaParaMarcar,
  insigniaDeAntes,
  pasaDeLoGastado,
  resumenDeContadas,
  textoAntesDeMarcar,
  textoDeGuardado,
  textoDeMesCerrado,
  textoDelCiclo,
} from './edicion-de-ya-contado';

/** El formato separa la «Q» con un espacio que no corta. */
const plano = (texto: string) => texto.replace(/\s/g, ' ');

const linea = { lineaId: 'l1', fecha: '2026-12-20' } as LineaPorAsignar;
const opciones: OpcionesDeYaContado = {
  porAsignar: '800.00',
  conIva: false,
  alPasarDelSaldo: 'avisar',
  impedimento: null,
  cargaCerrada: false,
  fechaDeEfecto: '2027-01-01',
  primerDiaAbierto: null,
  ciclos: [
    {
      cicloId: 'c1',
      codigo: 'PAP-1',
      nombre: 'Papaya lote 1',
      fechaDeCorte: '2026-12-31',
      saldo: '25000.00',
      yaMarcado: '0.00',
      renglones: [{ rubroNombre: 'Fletes', monto: '1500.00' }],
    },
  ],
};
const edicion = edicionDeYaContado(linea, opciones, true);
const marca = { monto: '800.00', estado: 'vigente', avisos: [] } as unknown as CompraYaContada;

beforeEach(() => setActivePinia(createPinia()));

describe('la ventana «Este gasto ya está contado»', () => {
  it('propone todo lo pendiente en la única siembra y dice con qué empezó', () => {
    expect(edicion).toMatchObject({ cicloId: 'c1', monto: '800.00' });
    expect(plano(textoDelCiclo(opciones.ciclos[0]!))).toContain('Q 1,500.00 en Fletes');
    expect(insigniaDeAntes(linea)).toBe('De antes de empezar (20/12/2026)');
  });

  it('no deja guardar sin siembra, sin monto, de más o fuera de plazo', () => {
    expect(faltaParaMarcar(edicion)).toBeNull();
    expect(faltaParaMarcar({ ...edicion, cicloId: null })).toBe('Elija la siembra.');
    expect(faltaParaMarcar({ ...edicion, monto: '' })).toContain('Escriba');
    expect(plano(faltaParaMarcar({ ...edicion, monto: '800.01' })!)).toContain('solo quedan Q 800.00');
    expect(faltaParaMarcar({ ...edicion, opciones: { ...opciones, impedimento: 'Tarde' } })).toBe('Tarde');
  });

  it('avisa al pasar de lo gastado', () => {
    const casiLleno = { ...opciones, ciclos: [{ ...opciones.ciclos[0]!, yaMarcado: '24500.00' }] };

    expect(pasaDeLoGastado(edicion)).toBe(false);
    expect(pasaDeLoGastado({ ...edicion, opciones: casiLleno })).toBe(true);
  });

  it('dice lo que va a pasar y la fecha si el mes está cerrado', () => {
    expect(plano(textoAntesDeMarcar(edicion))).toContain('Q 800.00 salen del gasto de enero de 2027');
    expect(textoDeMesCerrado(opciones)).toBe('');
    expect(textoDeMesCerrado({ ...opciones, primerDiaAbierto: '2027-02-01' })).toBe(
      'Enero de 2027 ya está cerrado: el cambio queda con fecha 01/02/2027.',
    );
    expect(ayudaDelMonto(true)).toContain('Con el IVA incluido.');
    expect(datosDeYaContado(edicion, true)).toMatchObject({ lineaId: 'l1', confirmarMayorQueElSaldo: true });
  });

  it('si el primer día abierto ya es de otro año, dice que va a otros ingresos, y sin Contabilidad no la nombra', () => {
    const otroAnio = { ...opciones, primerDiaAbierto: '2028-01-01' };
    const conContabilidad = plano(textoAntesDeMarcar({ ...edicion, opciones: otroAnio }));
    const sinContabilidad = plano(textoAntesDeMarcar({ ...edicion, opciones: otroAnio, conContabilidad: false }));
    const mismoAnio = { ...opciones, primerDiaAbierto: '2027-02-01' };

    expect(conContabilidad).toContain('Q 800.00 se anotan como otros ingresos en enero de 2028');
    expect(conContabilidad).toContain('quedó en 2027');
    expect(sinContabilidad).toContain('salen del gasto de enero de 2028');
    expect(plano(textoAntesDeMarcar({ ...edicion, opciones: mismoAnio }))).toContain('del gasto de febrero de 2027');
  });

  it('solo nombra la apertura con Contabilidad y sin dar por hecha la partida', () => {
    expect(plano(textoDeGuardado(marca, true))).toContain('Si la contabilidad anota la partida');
    expect(plano(textoDeGuardado(marca, true))).toContain('saldar Q 800.00');
    expect(textoDeGuardado(marca, false)).toBe('Listo. No se sumó a la siembra.');
    const sinPartida = { ...marca, avisos: [{ codigo: 'ya_contado_sin_partida' as const, mensaje: 'Sin partida.' }] };
    expect(textoDeGuardado(sinPartida, true)).toBe('Listo. No se sumó a la siembra. Sin partida.');
  });

  it('resume solo las marcas vigentes', () => {
    expect(plano(resumenDeContadas([marca, { ...marca, estado: 'anulada' }]))).toBe(
      'Compras ya contadas aquí: 1, Q 800.00',
    );
  });
});
