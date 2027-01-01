import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  CargaInicialDePrueba,
  ConfiguracionDeLaCargaDePrueba,
  PermisoDeMontosDePrueba,
  SaldosInicialesEnMemoria,
} from '../../../pruebas/dobles-de-saldos-iniciales.js';
import type { SolicitudDeSaldoInicial } from '../../dto/saldo-inicial.dto.js';
import { ObtenerTotalesDeSaldos } from './consultas-de-saldos-iniciales.js';
import { CrearSaldoInicial } from './crear-saldo-inicial.js';
import { RevisarCierreDeCargaEnPlanilla } from './revisar-cierre-de-carga-en-planilla.js';

const operador = operadorDePrueba();
const ANA = randomUUID();
const LUIS = randomUUID();
const ROSA = randomUUID();

const relacionDe = () => ({
  relacionId: randomUUID(),
  localidadId: randomUUID(),
  grupoDePagoId: null,
  antiguedadDesde: '2020-01-01',
});

/** Un saldo sin ninguna incoherencia; cada prueba cambia lo que quiere probar. */
const saldo = (trabajadorId: string, cambios: Partial<SolicitudDeSaldoInicial> = {}): SolicitudDeSaldoInicial => ({
  trabajadorId,
  ordinarioDesdeDic: '12000.00',
  ordinarioDesdeJul: '9000.00',
  promedioUltimos6Meses: '2000.00',
  diasDeVacacionesPendientes: '7.50',
  diasSuspendidosDesdeDic: null,
  diasSuspendidosDesdeJul: null,
  diasGozadosACuenta: null,
  provisionAguinaldo: '1000.00',
  provisionBono14: '1000.00',
  provisionVacaciones: '500.00',
  provisionIndemnizacion: '0.00',
  isrRetenidoEnElAnio: '0.00',
  aguinaldoPagadoDelPeriodo: '0.00',
  bono14PagadoDelPeriodo: '0.00',
  promedioDiarioDeVacaciones: '85.00',
  aguinaldoPendientePeriodoAnterior: '300.00',
  bono14PendientePeriodoAnterior: '0.00',
  aguinaldoPendienteEnCeroConfirmado: true,
  bono14PendienteEnCeroConfirmado: true,
  ...cambios,
});

let registros: SaldosInicialesEnMemoria;
let configuracion: ConfiguracionDeLaCargaDePrueba;
let permisoDeMontos: PermisoDeMontosDePrueba;
let crear: CrearSaldoInicial;
let revisar: RevisarCierreDeCargaEnPlanilla;
let totales: ObtenerTotalesDeSaldos;

let hayTrabajadores = true;

beforeEach(() => {
  hayTrabajadores = true;
  registros = new SaldosInicialesEnMemoria([
    { id: ANA, nombre: 'Ana Pérez', codigo: 'T-0001', relacion: relacionDe(), fechaDeInicio: '2024-05-01' },
    { id: LUIS, nombre: 'Luis Gómez', codigo: 'T-0002', relacion: relacionDe(), fechaDeInicio: '2025-01-10' },
    { id: ROSA, nombre: 'Rosa Díaz', codigo: 'T-0003', relacion: relacionDe(), fechaDeInicio: '2023-02-01' },
  ]);
  configuracion = new ConfiguracionDeLaCargaDePrueba();
  permisoDeMontos = new PermisoDeMontosDePrueba();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria: new AuditoriaEnMemoria(),
    cargaInicial: new CargaInicialDePrueba(),
    configuracion,
    permisoDeMontos,
    trabajadores: { enLaEmpresa: async () => hayTrabajadores },
  };
  crear = new CrearSaldoInicial(dependencias);
  revisar = new RevisarCierreDeCargaEnPlanilla(dependencias);
  totales = new ObtenerTotalesDeSaldos(dependencias);
});

const revision = async (fechaDeInicio = '2026-03-01') => (await revisar.ejecutar(operador, { fechaDeInicio }))!;
const codigos = async (fechaDeInicio?: string) => (await revision(fechaDeInicio)).hallazgos.map(({ codigo }) => codigo);

describe('sin ningún trabajador', () => {
  it('Planilla no dice nada en la revisión de la carga', async () => {
    hayTrabajadores = false;

    expect(await revisar.ejecutar(operador, { fechaDeInicio: '2026-03-01' })).toBeNull();
  });
});

describe('avisos de coherencia de la revisión del cierre', () => {
  it('una carga sin problemas solo trae los avisos de quien falta', async () => {
    await crear.ejecutar(operador, saldo(ANA));
    await crear.ejecutar(operador, saldo(LUIS));
    await crear.ejecutar(operador, saldo(ROSA));

    expect(await codigos()).toEqual([]);
  });

  it('avisa de lo que falta sin mostrar nunca un monto y nombra a quien el usuario ve', async () => {
    await crear.ejecutar(
      operador,
      saldo(ANA, {
        provisionAguinaldo: '0.00',
        provisionBono14: '0.00',
        provisionVacaciones: '0.00',
        promedioDiarioDeVacaciones: '0.00',
        promedioUltimos6Meses: '0.00',
        diasDeVacacionesPendientes: '45.00',
      }),
    );

    const { hallazgos, cifras } = await revision();

    expect(hallazgos.map(({ codigo, nivel }) => [codigo, nivel])).toEqual([
      ['trabajador_sin_saldo_inicial', 'aviso'],
      ['trabajador_sin_saldo_inicial', 'aviso'],
      ['saldo_sin_provisiones', 'aviso'],
      ['vacaciones_sin_promedio', 'aviso'],
      ['vacaciones_pendientes_altas', 'aviso'],
      ['sin_promedio_de_seis_meses', 'aviso'],
    ]);
    expect(hallazgos.find(({ codigo }) => codigo === 'saldo_sin_provisiones')?.mensaje).toContain('Ana Pérez (T-0001)');
    expect(JSON.stringify(hallazgos)).not.toMatch(/\d{2,}\.\d{2}/);
    expect(cifras.map(({ clave }) => clave)).toEqual(['saldos']);
  });

  it('el texto de quien no tiene saldo dice qué falla sin él', async () => {
    const [primero] = (await revision()).hallazgos;

    for (const consecuencia of ['aguinaldo', 'Bono 14', 'vacaciones', 'finiquito', 'ISR']) {
      expect(primero?.mensaje).toContain(consecuencia);
    }
  });

  it('a quien el usuario no ve lo cuenta, sin nombre', async () => {
    await crear.ejecutar(
      operador,
      saldo(ANA, { provisionAguinaldo: '0', provisionBono14: '0', provisionVacaciones: '0' }),
    );
    await crear.ejecutar(
      operador,
      saldo(LUIS, { provisionAguinaldo: '0', provisionBono14: '0', provisionVacaciones: '0' }),
    );
    registros.invisibles.add(LUIS);

    const aviso = (await revision()).hallazgos.find(({ codigo }) => codigo === 'saldo_sin_provisiones');

    expect(aviso?.mensaje).toContain('Ana Pérez');
    expect(aviso?.mensaje).not.toContain('Luis');
    expect(aviso?.mensaje).toContain('y 1 persona más');
  });

  it('con el corte en diciembre espera aguinaldo pendiente y con el 31 avisa del ISR del año', async () => {
    await crear.ejecutar(
      operador,
      saldo(ANA, { aguinaldoPendientePeriodoAnterior: '0', isrRetenidoEnElAnio: '800.00' }),
    );

    expect(await codigos('2027-01-01')).toEqual([
      'trabajador_sin_saldo_inicial',
      'trabajador_sin_saldo_inicial',
      'aguinaldo_pendiente_esperado',
      'isr_del_anio_con_corte_al_31_12',
    ]);
  });

  it('con el corte en julio espera Bono 14 pendiente', async () => {
    await crear.ejecutar(operador, saldo(ANA));
    await crear.ejecutar(operador, saldo(LUIS));
    await crear.ejecutar(operador, saldo(ROSA));

    expect(await codigos('2026-07-10')).toEqual(['bono_14_pendiente_esperado']);
  });

  it('avisa de la indemnización cargada solo si la política de la empresa es ninguna', async () => {
    await crear.ejecutar(operador, saldo(ANA, { provisionIndemnizacion: '300.00' }));
    configuracion.ajustes = { ...configuracion.ajustes, politicaDeIndemnizacion: 'ninguna' };

    expect(await codigos()).toContain('indemnizacion_sin_politica');
  });

  it('el tope de vacaciones sale de la configuración', async () => {
    await crear.ejecutar(operador, saldo(ANA, { diasDeVacacionesPendientes: '20.00' }));
    expect(await codigos()).not.toContain('vacaciones_pendientes_altas');

    configuracion.ajustes = { ...configuracion.ajustes, topeDeDiasDeVacaciones: 15 };

    expect(await codigos()).toContain('vacaciones_pendientes_altas');
  });
});

describe('montos en la revisión (planilla.carga_inicial.montos_en_revision)', () => {
  it('con totales suma cada provisión de lo que el usuario ve, nunca por persona ni el ISR', async () => {
    await crear.ejecutar(operador, saldo(ANA, { isrRetenidoEnElAnio: '999.00' }));
    await crear.ejecutar(operador, saldo(LUIS, { provisionAguinaldo: '250.50' }));
    registros.invisibles.add(LUIS);
    configuracion.ajustes = { ...configuracion.ajustes, montosEnRevision: 'totales' };

    const { cifras } = await revision();

    expect(cifras.map(({ clave, valor }) => [clave, valor])).toEqual([
      ['saldos', '2'],
      ['total_provision_aguinaldo', '1000.00'],
      ['total_provision_bono14', '1000.00'],
      ['total_provision_vacaciones', '500.00'],
      ['total_provision_indemnizacion', '0.00'],
    ]);
    expect(cifras.every(({ registro }) => registro === null)).toBe(true);
    expect(JSON.stringify(cifras)).not.toContain('999');
  });

  it('sin permiso de ver montos no hay ninguna cifra de dinero, aunque la empresa pida totales', async () => {
    await crear.ejecutar(operador, saldo(ANA));
    configuracion.ajustes = { ...configuracion.ajustes, montosEnRevision: 'totales' };
    permisoDeMontos.concedido = false;

    const { cifras } = await revision();

    expect(cifras.map(({ clave }) => clave)).toEqual(['saldos']);
  });
});

describe('totales por tipo de provisión (cuadre propio de Planilla)', () => {
  it('suma lo que el usuario ve y dice que es parcial si hay saldos que no ve', async () => {
    await crear.ejecutar(operador, saldo(ANA));
    await crear.ejecutar(operador, saldo(LUIS, { provisionVacaciones: '0.25' }));

    expect(await totales.ejecutar(operador)).toEqual({
      saldos: 2,
      aguinaldo: '2000.00',
      bono14: '2000.00',
      vacaciones: '500.25',
      indemnizacion: '0.00',
      parcial: false,
    });

    registros.invisibles.add(LUIS);

    expect(await totales.ejecutar(operador)).toMatchObject({ saldos: 1, vacaciones: '500.00', parcial: true });
  });

  it('sin saldos todo es cero y no es parcial', async () => {
    expect(await totales.ejecutar(operador)).toEqual({
      saldos: 0,
      aguinaldo: '0.00',
      bono14: '0.00',
      vacaciones: '0.00',
      indemnizacion: '0.00',
      parcial: false,
    });
  });
});
