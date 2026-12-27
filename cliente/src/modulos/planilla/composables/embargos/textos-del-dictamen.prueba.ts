import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { Autorizacion, SolicitudPendiente } from '../../servicios/embargos.tipos';
import { ayudaDelCierre } from '../descuentos/cierre-de-descuento';
import { vigenciaDeLoPendiente } from '../descuentos/detalles-del-embargo';
import { resumenDelCierre } from '../descuentos/resumen-del-cierre';
import { preguntaDe } from './decision-de-autorizacion';
import { erroresDeResolucion, resolucionVacia, resumenDeLaResolucion } from './edicion-de-resolucion';
import { totalQueContradiceLosAtrasos } from './edicion-del-oficio';
import { TITULOS_DE_AUTORIZACION, efectoDeAutorizar } from './textos-de-autorizaciones';

const HOY = '2026-12-24';

beforeEach(() => setActivePinia(createPinia()));

describe('cerrar un embargo', () => {
  it('no basta lo que diga el acreedor, y anular no es levantar', () => {
    expect(ayudaDelCierre('terminar', 'embargo_alimentos')).toContain('debe comunicarlo el juzgado');
    expect(ayudaDelCierre('anular', 'embargo_comun')).toContain('use «Terminar»');
    expect(ayudaDelCierre('anular', 'prestamo_de_tercero')).not.toContain('juzgado');
  });

  it('lo ya retenido no es de la empresa', () => {
    const orden = { clase: 'embargo_comun', saldo: null, montoTotal: null } as unknown as Descuento;
    expect(resumenDelCierre(orden, 'terminar').join(' ')).toContain('no es de la empresa');
  });

  it('mal registrada: ni el resumen ni la ayuda hablan de la resolución como si la hubiera', () => {
    const orden = { clase: 'embargo_comun', saldo: null, montoTotal: null } as unknown as Descuento;
    const resumen = resumenDelCierre(orden, 'terminar', { porErrorDeRegistro: true });
    expect(resumen).toEqual([
      'Queda solicitado: la orden sigue vigente y reteniendo hasta que otra persona lo autorice.',
      'Lo ya retenido no es de la empresa: queda guardado. No se entrega al acreedor; después se pide devolvérselo a la persona.',
    ]);
    const ayuda = ayudaDelCierre('terminar', 'embargo_comun', true);
    expect(ayuda).toContain('Explique qué se registró mal');
    expect(ayuda).toContain('Si el juzgado la levantó, no use esta opción');
    expect(ayuda).not.toContain('Por ejemplo, el juzgado levantó');
  });

  it('rechazar la terminación avisa que la orden sigue reteniendo', () => {
    const solicitud = { tipo: 'terminar', trabajadorNombre: 'Juan' } as Autorizacion;
    expect(preguntaDe('rechazar', solicitud, null).mensaje).toContain('sigue reteniendo');
  });
});

describe('una resolución sobre lo retenido', () => {
  const sobreLoRetenido = { ...resolucionVacia(HOY), tipo: 'sobre_lo_retenido' as const, fecha: HOY };

  it('pide confirmar que llegó del juzgado y no ofrece «No lo dice» en su mensaje', () => {
    const errores = erroresDeResolucion(sobreLoRetenido, HOY);
    expect(errores).toHaveProperty('llegoDelJuzgado');
    expect(errores.destinoDeLoRetenido).not.toContain('No lo dice');
    expect(erroresDeResolucion({ ...sobreLoRetenido, tipo: 'levantamiento' }, HOY).destinoDeLoRetenido).toContain(
      'No lo dice',
    );
  });

  it('al registrar una de no entregar dice que la orden sigue reteniendo', () => {
    const resumen = resumenDeLaResolucion({ ...sobreLoRetenido, tipo: 'no_pagar' });
    expect(resumen).toContain('sigue reteniendo');
    expect(resumen).not.toContain('no mueve dinero');
    expect(resumenDeLaResolucion(sobreLoRetenido)).toContain('Si fija un plazo');
  });
});

describe('avisos que no bloquean', () => {
  it('avisa de un monto total con «No los ordena»', () => {
    expect(totalQueContradiceLosAtrasos({ traeAtrasos: 'no_los_ordena', montoTotal: '5000' })).toBe(true);
    expect(totalQueContradiceLosAtrasos({ traeAtrasos: 'no_los_ordena', montoTotal: ' ' })).toBe(false);
    expect(totalQueContradiceLosAtrasos({ traeAtrasos: 'si', montoTotal: '5000' })).toBe(false);
  });

  it('no dice que no rige una orden que ya retiene', () => {
    const alta = { tipo: 'alta_anterior' } as SolicitudPendiente;
    const fin = { tipo: 'terminar' } as SolicitudPendiente;
    expect(vigenciaDeLoPendiente([alta])).toContain('falta confirmar su fecha');
    expect(vigenciaDeLoPendiente([alta, fin])).toBe('La orden ya retiene; lo demás todavía no rige.');
    expect(vigenciaDeLoPendiente([fin])).toBe('Todavía no rige.');
  });
});

describe('quien autoriza', () => {
  it('lee un título corto y, en el efecto, la consecuencia', () => {
    expect(TITULOS_DE_AUTORIZACION.anular).toBe('Anular la orden');
    expect(TITULOS_DE_AUTORIZACION.alta_anterior).toBe('Confirmar una orden recibida antes que otra');
    expect(efectoDeAutorizar({ tipo: 'anular', monto: null })).toContain('no la anule: se termina');
    expect(efectoDeAutorizar({ tipo: 'corregir_alcance', monto: null })).toContain('puede soltar dinero');
  });

  it('al cerrar por error sabe que la orden deja de contar, suelta dinero y no se reabre', () => {
    const efecto = efectoDeAutorizar({ tipo: 'terminar_por_error', monto: null });
    expect(efecto).toContain('ya no cuenta frente a las demás: puede soltar dinero retenido');
    expect(efecto).toContain('No se puede reabrir');
    expect(efecto).toContain('rechácela');
  });
});
