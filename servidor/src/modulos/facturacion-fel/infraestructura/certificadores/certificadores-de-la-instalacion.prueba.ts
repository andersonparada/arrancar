import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../core/compartido/pruebas/dobles-compartidos.js';
import { LectorDeConfiguracion } from '../../../core/configuracion/aplicacion/lector-de-configuracion.js';
import {
  CatalogoFijo,
  InstalacionFija,
  RepositorioConfiguracionesEnMemoria,
} from '../../../core/configuracion/pruebas/dobles-de-configuracion.js';
import { CONFIGURACION_DE_FACTURACION_FEL } from '../../configuracion.js';
import { CertificadorQueTraduce } from '../../pruebas/certificador-que-traduce.js';
import { respuestaDe, transporteQueContesta } from '../../pruebas/contrato-de-certificador.soporte.js';
import { CertificadoresDeLaInstalacion } from './certificadores-de-la-instalacion.js';
import { CertificadorSimulado } from './simulador/certificador-simulado.js';

const { transporte } = transporteQueContesta(() => respuestaDe('{}'));
const programados = new Map(
  [new CertificadorSimulado(), new CertificadorQueTraduce(transporte)].map((uno) => [uno.clave, uno]),
);

async function habilitados(deLaInstalacion: Record<string, unknown> = {}) {
  const lector = new LectorDeConfiguracion({
    catalogo: new CatalogoFijo({ 'facturacion-fel': [...CONFIGURACION_DE_FACTURACION_FEL] }),
    repositorio: new RepositorioConfiguracionesEnMemoria(),
    instalacion: new InstalacionFija(deLaInstalacion),
  });
  const certificadores = new CertificadoresDeLaInstalacion(programados, lector);
  return (await certificadores.habilitados(operadorDePrueba())).map((uno) => uno.clave);
}

describe('certificadores habilitados en la instalación', () => {
  it('sin tocar la configuración, todos los programados, también el recién agregado', async () => {
    expect(await habilitados()).toEqual(['simulador', 'traductor']);
  });

  it('con una lista escrita, solo esos', async () => {
    const lista = { 'facturacion-fel.certificadores.habilitados': ['traductor', 'no-programado'] };

    expect(await habilitados(lista)).toEqual(['traductor']);
  });
});
