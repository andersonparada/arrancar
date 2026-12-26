import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FuncionesDeEmpresa } from '../../../dominio/funciones-de-empresa.js';
import type { SolicitudDeCambioDeFunciones } from '../../dto/funciones.dto.js';
import {
  AutorizacionesEnMemoria,
  CandadoEnMemoria,
  ConsultasParaApagarEnMemoria,
  FuncionesEnMemoria,
  InventariosPeriodicosEnMemoria,
  NovedadesDeAccesoEnMemoria,
  PerdidasDeAccesoEnMemoria,
  PersonasEnMemoria,
  ModulosParaEncenderEnMemoria,
} from '../../funciones/dobles-de-funciones.soporte.js';
import { LimiteDeFallosPorUsuario } from '../../funciones/limite-de-fallos-por-usuario.js';
import { PreparadorDeAutorizacion } from '../../funciones/preparador-de-autorizacion.js';
import { RevisorAlApagar } from '../../funciones/revisor-al-apagar.js';
import { RevisorAlEncender } from '../../funciones/revisor-al-encender.js';
import { SegundaPersona } from '../../funciones/segunda-persona.js';
import { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { CambiarFunciones } from './cambiar-funciones.js';

const CON_CAJA: FuncionesDeEmpresa = { caja: true, credito: true, cartera: true, controlDeExistencias: true };
const SIN_CAJA: FuncionesDeEmpresa = { ...CON_CAJA, caja: false };
const YO = 'usuario-yo';
const OTRA = 'usuario-otra';

let funciones: FuncionesEnMemoria;
let personas: PersonasEnMemoria;
let perdidas: PerdidasDeAccesoEnMemoria;
let novedades: NovedadesDeAccesoEnMemoria;
let auditoria: AuditoriaEnMemoria;
let autorizaciones: AutorizacionesEnMemoria;
let verificadas: string[];
let cambiar: CambiarFunciones;
let operador: Operador;

beforeEach(() => {
  funciones = new FuncionesEnMemoria(CON_CAJA);
  personas = new PersonasEnMemoria([YO, OTRA], { 'otra:clave-de-otra': OTRA });
  verificadas = [];
  const verificar = personas.verificarCredencial.bind(personas);
  personas.verificarCredencial = async (credencial) => {
    verificadas.push(credencial.usuario);
    return verificar(credencial);
  };
  perdidas = new PerdidasDeAccesoEnMemoria();
  novedades = new NovedadesDeAccesoEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  autorizaciones = new AutorizacionesEnMemoria();
  const candado = new CandadoEnMemoria();
  const guardia = new GuardiaDeFunciones({ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), funciones, candado });
  cambiar = new CambiarFunciones({
    guardia,
    funciones,
    candado,
    revisor: new RevisorAlApagar(new ConsultasParaApagarEnMemoria()),
    encendido: new RevisorAlEncender(new ModulosParaEncenderEnMemoria()),
    autorizacion: new PreparadorDeAutorizacion({
      guardia,
      segundaPersona: new SegundaPersona(personas, 'cuentas-por-cobrar.funciones.configurar'),
      perdidas,
      novedades,
      permiso: 'cuentas-por-cobrar.funciones.configurar',
      limite: new LimiteDeFallosPorUsuario({ maximo: 3 }),
      auditoria,
    }),
    autorizaciones,
    inventarios: new InventariosPeriodicosEnMemoria(),
    auditoria,
    reloj: new RelojFijo('2026-11-30'),
  });
  operador = operadorDePrueba({ usuarioId: YO, recursosAlcanceTotal: ['cuentas-por-cobrar.cajas'] });
});

const solicitud = (cambios: Partial<SolicitudDeCambioDeFunciones> = {}): SolicitudDeCambioDeFunciones => ({
  ...CON_CAJA,
  motivo: 'Cambio de prueba',
  ...cambios,
});

const intento = (contrasena: string, cambios: Partial<SolicitudDeCambioDeFunciones> = {}) =>
  solicitud({ caja: false, segundaPersona: { usuario: 'otra', contrasena }, ...cambios });

describe('CambiarFunciones: la credencial solo se verifica si el cambio la necesita', () => {
  it('sin cambios no verifica la credencial ni la distingue: acierta o falla, responde igual', async () => {
    funciones.actuales = SIN_CAJA;

    const buena = await cambiar.ejecutar(operador, intento('clave-de-otra'));
    const mala = await cambiar.ejecutar(operador, intento('mala'));

    expect(buena).toEqual(mala);
    expect(verificadas).toEqual([]);
    expect(auditoria.entradas).toEqual([]);
  });

  it('una combinación inválida se rechaza antes de verificar la credencial', async () => {
    await expect(cambiar.ejecutar(operador, intento('clave-de-otra', { cartera: false }))).rejects.toMatchObject({
      codigo: 'credito_sin_cartera',
    });
    expect(verificadas).toEqual([]);
  });

  it('un cambio que solo enciende no verifica la credencial', async () => {
    funciones.actuales = SIN_CAJA;

    await cambiar.ejecutar(operador, solicitud({ caja: true, segundaPersona: { usuario: 'otra', contrasena: 'x' } }));

    expect(verificadas).toEqual([]);
  });

  it('si el cambio apaga y no se preparó la autorización, la pide en vez de autoaprobar', async () => {
    const lectura = funciones.leer.bind(funciones);
    let lecturas = 0;
    funciones.leer = async () => (lecturas++ === 0 ? SIN_CAJA : lectura());
    personas.usuariosConPermiso = [YO];

    await expect(cambiar.ejecutar(operador, solicitud({ caja: false }))).rejects.toMatchObject({
      codigo: 'autorizacion_requerida',
    });
  });
});

describe('CambiarFunciones: los fallos de autorización', () => {
  it('cada fallo queda auditado con quién pide y a quién intentó, sin la contraseña', async () => {
    await expect(cambiar.ejecutar(operador, intento('secreta-equivocada'))).rejects.toMatchObject({
      codigo: 'autorizacion_invalida',
    });

    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'cuentas-por-cobrar.autorizaciones',
      accion: 'autorizar_fallida',
      anterior: { solicitadaPor: YO, usuarioIntentado: 'otra', apaga: ['caja'] },
    });
    expect(JSON.stringify(auditoria.entradas)).not.toContain('secreta-equivocada');
  });

  it('tras el máximo de fallos con un usuario, aunque los pida otra persona, se bloquea con 429', async () => {
    for (let i = 0; i < 3; i++) await expect(cambiar.ejecutar(operador, intento('mala'))).rejects.toBeDefined();
    const otroOperador = operadorDePrueba({ usuarioId: OTRA, recursosAlcanceTotal: ['cuentas-por-cobrar.cajas'] });

    const bloqueado = cambiar.ejecutar(otroOperador, intento('clave-de-otra'));

    await expect(bloqueado).rejects.toMatchObject({ codigo: 'demasiados_intentos_de_autorizacion' });
    expect(verificadas).toHaveLength(3);
  });
});

const perdidaDe = (usuarioId: string, comprobada = true) => ({
  usuarioId,
  quitadaEn: new Date('2026-11-14T18:00:00Z'),
  comprobada,
});

describe('CambiarFunciones: la autoaprobación y los cambios de acceso recientes', () => {
  beforeEach(() => {
    personas.usuariosConPermiso = [YO];
  });

  it('sin pérdidas de acceso recientes, una sola persona se autoaprueba', async () => {
    await cambiar.ejecutar(operador, solicitud({ caja: false }));

    expect(autorizaciones.registradas).toMatchObject([{ autoaprobada: true }]);
    expect(perdidas.preguntadas).toEqual([
      { dias: 30, permiso: 'cuentas-por-cobrar.funciones.configurar', verTodas: null },
    ]);
  });

  it('soporte, sin nadie más que autorice, no queda autoaprobado y la función sigue encendida', async () => {
    personas.usuariosConPermiso = [];
    const soporte = { ...operador, esSuperacceso: true };

    await expect(cambiar.ejecutar(soporte, solicitud({ caja: false }))).rejects.toMatchObject({
      codigo: 'autorizacion_requerida',
    });
    expect(funciones.actuales).toEqual(CON_CAJA);
    expect(autorizaciones.registradas).toEqual([]);
  });

  it('si otra persona perdió el permiso en los últimos 30 días no se autoaprueba y nada cambia', async () => {
    perdidas.perdidas = [perdidaDe(OTRA)];

    await expect(cambiar.ejecutar(operador, solicitud({ caja: false }))).rejects.toMatchObject({
      codigo: 'autoaprobacion_bloqueada',
      message: expect.stringContaining('hasta el 14/12/2026, porque hace poco'),
    });
    expect(funciones.actuales).toEqual(CON_CAJA);
    expect(autorizaciones.registradas).toEqual([]);
  });

  it('lo que perdió quien pide no lo bloquea', async () => {
    perdidas.perdidas = [perdidaDe(YO)];

    await cambiar.ejecutar(operador, solicitud({ caja: false }));

    expect(funciones.actuales).toEqual(SIN_CAJA);
  });

  it('si no se puede comprobar que tenía el permiso, la duda también bloquea y se dice', async () => {
    perdidas.perdidas = [perdidaDe(OTRA, false)];

    await expect(cambiar.ejecutar(operador, solicitud({ caja: false }))).rejects.toMatchObject({
      message: expect.stringContaining('no se puede comprobar'),
    });
  });

  it('con otra persona que autoriza no se revisa el bloqueo', async () => {
    perdidas.perdidas = [perdidaDe(OTRA)];
    personas.usuariosConPermiso = [YO, OTRA];

    await cambiar.ejecutar(operador, intento('clave-de-otra'));

    expect(funciones.actuales).toEqual(SIN_CAJA);
  });
});

describe('CambiarFunciones: una persona de confianza reciente no autoriza (§24.8-K)', () => {
  it('quien fue creado, recibió el permiso o le pusieron la contraseña es rechazado como los demás fallos', async () => {
    novedades.recientes.add(OTRA);

    await expect(cambiar.ejecutar(operador, intento('clave-de-otra'))).rejects.toMatchObject({
      codigo: 'autorizacion_invalida',
    });

    expect(funciones.actuales).toEqual(CON_CAJA);
    expect(auditoria.entradas).toMatchObject([{ accion: 'autorizar_fallida', anterior: { usuarioIntentado: 'otra' } }]);
  });

  it('sin credencial tampoco se autoaprueba: la persona reciente cuenta como otra y la autorización se pide', async () => {
    novedades.recientes.add(OTRA);

    await expect(cambiar.ejecutar(operador, solicitud({ caja: false }))).rejects.toMatchObject({
      codigo: 'autorizacion_requerida',
    });
  });

  it('una persona que ya no es reciente sí autoriza', async () => {
    await cambiar.ejecutar(operador, intento('clave-de-otra'));

    expect(funciones.actuales).toEqual(SIN_CAJA);
  });
});
