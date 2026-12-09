import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AdoptarVersionDeLaChequera } from '../aplicacion/casos-uso/chequeras/adoptar-version-de-la-chequera.js';
import { AsignarFormatoALaChequera } from '../aplicacion/casos-uso/chequeras/asignar-formato-a-la-chequera.js';
import {
  ArmarPruebaDeLaChequera,
  ObtenerFormatoDeLaChequera,
} from '../aplicacion/casos-uso/chequeras/consultar-formato-de-la-chequera.js';
import { CrearChequera } from '../aplicacion/casos-uso/chequeras/crear-chequera.js';
import { MarcarChequeraProbada } from '../aplicacion/casos-uso/chequeras/marcar-chequera-probada.js';
import type { ChequeraDto } from '../aplicacion/dto/chequera.dto.js';
import { FormatoGuardado } from '../dominio/formato-guardado.js';
import { huellaDelFormato } from '../dominio/formatos-de-cheque/huella-del-formato.js';
import type { FormatoDeCheque } from '../dominio/formatos-de-cheque/tipos.js';
import { ChequerasEnMemoria } from './dobles-de-chequeras.js';
import { ChequesEnMemoria, LimiteDeChequeraFijo } from './dobles-de-cheques.js';
import { FormatosDeChequeEnMemoria, LugarDeEmisionFijo } from './dobles-de-formatos-de-cheque.js';
import { MovimientosEnMemoria } from './dobles-de-movimientos.js';
import { PlantillasDeChequeEnMemoria } from './dobles-de-plantillas-de-cheque.js';

export const CUENTA_BANCARIA = '00000000-0000-4000-8000-000000000001';
const CUENTA = Identificador.desde<'Cuenta'>('00000000-0000-4000-8000-0000000000cc');

/** Todo lo que las pruebas del formato de una chequera necesitan, en memoria y con los casos de uso ya armados. */
export class EscenarioDelFormatoDeLaChequera {
  readonly operador = operadorDePrueba();
  readonly auditoria = new AuditoriaEnMemoria();
  readonly formatos = new FormatosDeChequeEnMemoria();
  readonly plantillas = new PlantillasDeChequeEnMemoria();
  readonly cheques = new ChequesEnMemoria();
  readonly chequeras = new ChequerasEnMemoria(this.cheques);
  readonly crear: CrearChequera;
  readonly asignar: AsignarFormatoALaChequera;
  readonly adoptar: AdoptarVersionDeLaChequera;
  readonly probar: MarcarChequeraProbada;
  readonly formato: ObtenerFormatoDeLaChequera;
  readonly hoja: ArmarPruebaDeLaChequera;

  constructor() {
    const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
    const delFormato = {
      unidadDeTrabajo,
      repositorio: this.chequeras,
      repositorioDeFormatos: this.formatos,
      consultas: this.chequeras,
      plantillas: this.plantillas,
      auditoria: this.auditoria,
      reloj: new RelojFijo('2026-12-02'),
      lugarDeEmision: new LugarDeEmisionFijo(),
    };
    this.crear = this.armarCrear(unidadDeTrabajo);
    this.asignar = new AsignarFormatoALaChequera(delFormato);
    this.adoptar = new AdoptarVersionDeLaChequera(delFormato);
    this.probar = new MarcarChequeraProbada(delFormato);
    this.formato = new ObtenerFormatoDeLaChequera(delFormato);
    this.hoja = new ArmarPruebaDeLaChequera(delFormato);
  }

  private armarCrear(unidadDeTrabajo: UnidadDeTrabajoEnMemoria): CrearChequera {
    return new CrearChequera({
      unidadDeTrabajo,
      repositorio: this.chequeras,
      repositorioCheques: this.cheques,
      consultas: this.chequeras,
      consultasMovimientos: new MovimientosEnMemoria(),
      limiteDeChequera: new LimiteDeChequeraFijo(5000),
      auditoria: this.auditoria,
    });
  }

  /** Una chequera de la cuenta bancaria de prueba. */
  chequera(desde = 1, hasta = 10, serie: string | null = null): Promise<ChequeraDto> {
    return this.crear.ejecutar(this.operador, { cuentaBancariaId: CUENTA_BANCARIA, serie, desde, hasta });
  }

  /** Un formato de la cuenta en la versión 1 de su base. */
  async formatoNuevo(base = 'cheque_suelto', ajustes: Record<string, unknown> = {}): Promise<FormatoGuardado> {
    const formato = FormatoGuardado.crear(CUENTA, { nombre: `Formato ${base}`, base, ajustes }, 1);
    await this.formatos.agregar(formato);
    return formato;
  }

  /** Soporte publica una versión nueva de la base: la siguiente al último número, activa. */
  async publicarVersion(clave: string, cambio: (formato: FormatoDeCheque) => FormatoDeCheque): Promise<number> {
    const ultima = (await this.plantillas.ultimaVersion(clave))!;
    const formato = cambio(structuredClone(ultima.formato));
    const numero = ultima.numero + 1;
    await this.plantillas.agregarVersion({
      clave,
      numero,
      accion: 'publicar',
      nombre: ultima.nombre,
      descripcion: ultima.descripcion,
      formato,
      huella: huellaDelFormato(formato),
      activa: true,
      motivo: 'Se movieron medidas',
    });
    return numero;
  }

  /** Soporte retira la base: la última versión queda inactiva. */
  async retirarBase(clave: string): Promise<void> {
    const ultima = (await this.plantillas.ultimaVersion(clave))!;
    await this.plantillas.agregarVersion({ ...ultima, numero: ultima.numero + 1, accion: 'inactivar', activa: false });
  }
}
