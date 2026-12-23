import type { SolicitudDeForma, SolicitudDePrecio } from '../aplicacion/dto/labor.dto.js';
import { InactivarForma } from '../aplicacion/casos-uso/labores/cambiar-estado-de-forma.js';
import { CrearForma } from '../aplicacion/casos-uso/labores/crear-forma.js';
import { CrearLabor } from '../aplicacion/casos-uso/labores/crear-labor.js';
import { AgregarPrecioDeLabor } from '../aplicacion/casos-uso/precios-de-labor/agregar-precio.js';
import { escenarioDeLabores, finca } from './dobles-de-labores.js';

export const HOY = '2026-12-23';
export const vista = { verPrecios: true };
export const operador = {
  empresaId: '00000000-0000-4000-8000-000000000001',
  usuarioId: '00000000-0000-4000-8000-000000000002',
  cuentaId: '00000000-0000-4000-8000-000000000003',
  esSuperacceso: false,
};

const PRECIO_DE_HOY = {
  localidadId: null,
  precio: '12',
  vigenteDesde: HOY,
  motivo: null,
  acuerdoFirmadoEn: null,
};

const forma = (cambios: Partial<SolicitudDeForma>): SolicitudDeForma => ({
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

/** Una labor «Corte» con las fincas Norte y Sur, en memoria, y los atajos para armar sus formas y precios. */
class EscenarioDePrecios {
  mundo = escenarioDeLabores();
  laborId = '';

  reiniciar = async () => {
    this.mundo = escenarioDeLabores();
    this.mundo.escenario.localidades = [finca('norte', 'Norte'), finca('sur', 'Sur')];
    const datos = { nombre: 'Corte', destinoDelCosto: null, actividad: null };
    const solicitud = { ...datos, construccionOMejora: false, peligrosa: false };
    this.laborId = (await new CrearLabor(this.mundo.dependencias).ejecutar(operador, solicitud, vista)).id;
    return this.mundo;
  };

  crearForma = async (cambios: Partial<SolicitudDeForma> = {}): Promise<string> => {
    const pedida = { laborId: this.laborId, solicitud: forma(cambios), vista };
    const labor = await new CrearForma(this.mundo.dependencias).ejecutar(operador, pedida);
    return labor.formas.find((f) => f.variante === (cambios.variante ?? null))!.id;
  };

  poner = (formaDeLaborId: string, cambios: Partial<SolicitudDePrecio> = {}, comoVe = vista) =>
    new AgregarPrecioDeLabor(this.mundo.dependencias).ejecutar(
      operador,
      { ...PRECIO_DE_HOY, formaDeLaborId, ...cambios },
      comoVe,
    );

  inactivar = (formaId: string) =>
    new InactivarForma(this.mundo.dependencias).ejecutar(operador, { laborId: this.laborId, formaId, vista });

  /** La forma vieja, con esos precios e inactiva, y la nueva que la sustituye. */
  sustituir = async (...precios: Partial<SolicitudDePrecio>[]): Promise<string> => {
    const vieja = await this.crearForma({ variante: 'vieja' });
    for (const cambios of precios) await this.poner(vieja, cambios);
    await this.inactivar(vieja);
    return this.crearForma({ variante: 'nueva' });
  };
}

export const escenarioDePrecios = () => new EscenarioDePrecios();
