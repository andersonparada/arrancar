import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { ConsultasPresupuestos } from '../aplicacion/puertos/consultas-presupuestos.js';
import type { RepositorioPresupuestos } from '../aplicacion/puertos/repositorio-presupuestos.js';
import type {
  DatosDelCambio,
  RenglonConVigente,
  RepositorioRenglones,
} from '../aplicacion/puertos/repositorio-renglones.js';
import type { CambioDto, PresupuestoDto, RenglonDto } from '../aplicacion/dto/presupuesto.dto.js';
import type { LineaDeCambio } from '../dominio/cambios.js';
import { desplazarMes } from '../dominio/meses.js';
import type { Presupuesto, PresupuestoId } from '../dominio/presupuesto.js';
import type { Renglon } from '../dominio/renglon.js';
import type { RubrosEnMemoria } from './dobles-de-rubros.js';

/** Presupuestos, renglones y cambios en memoria: hace de repositorios y de consultas. */
export class PresupuestosEnMemoria implements RepositorioPresupuestos, RepositorioRenglones, ConsultasPresupuestos {
  private readonly presupuestos = new Map<string, Presupuesto>();
  private readonly filas = new Map<string, Renglon>();
  private readonly historial: CambioDto[] = [];

  constructor(private readonly rubros: RubrosEnMemoria) {}

  async buscarPresupuesto(id: PresupuestoId) {
    return this.presupuestos.get(id.valor) ?? null;
  }

  async bloquear(id: PresupuestoId) {
    return this.presupuestos.get(id.valor) ?? null;
  }

  async agregar(nuevo: Presupuesto | readonly Renglon[], envio?: { clave: string; huella: string } | null) {
    if (envio) this.envios.set(envio.clave, envio.huella);
    if (Array.isArray(nuevo)) nuevo.forEach((renglon: Renglon) => this.filas.set(renglon.id.valor, renglon));
    else this.presupuestos.set((nuevo as Presupuesto).id.valor, nuevo as Presupuesto);
  }

  async guardar(registro: Presupuesto | Renglon) {
    if ('presupuestoId' in registro.instantanea()) this.filas.set(registro.id.valor, registro as Renglon);
    else this.presupuestos.set(registro.id.valor, registro as Presupuesto);
  }

  async eliminar(registro: Presupuesto | Renglon) {
    this.presupuestos.delete(registro.id.valor);
    this.filas.delete(registro.id.valor);
  }

  async otroPrincipalEnSusMeses(presupuesto: Presupuesto) {
    const rango = (p: Presupuesto) => {
      const { mesInicial, meses } = p.instantanea();
      return [mesInicial, desplazarMes(mesInicial, meses)] as const;
    };
    const [desde, hasta] = rango(presupuesto);
    const cruzado = [...this.presupuestos.values()].find((otro) => {
      const [inicio, fin] = rango(otro);
      return otro.id.valor !== presupuesto.id.valor && otro.instantanea().esPrincipal && inicio < hasta && desde < fin;
    });
    return cruzado?.instantanea().nombre ?? null;
  }

  async hayAprobados() {
    return [...this.presupuestos.values()].some((p) => p.instantanea().estado !== 'borrador');
  }

  private vigente(renglon: Renglon): number {
    const suyos = this.historial.filter((cambio) => cambio.renglonId === renglon.id.valor);
    return suyos.reduce((total, c) => total + Math.round(Number(c.monto) * 100), renglon.instantanea().montoCentavos);
  }

  private de(presupuestoId: string): Renglon[] {
    return [...this.filas.values()].filter((r) => r.instantanea().presupuestoId === presupuestoId);
  }

  private async conVigente(renglon: Renglon): Promise<RenglonConVigente> {
    const rubro = await this.rubros.obtener(renglon.instantanea().rubroId);
    const vigenteEnCentavos = this.vigente(renglon);
    return { id: renglon.id.valor, mide: rubro.mide, rubroActivo: rubro.activo, vigenteEnCentavos, renglon };
  }

  async dePresupuesto(presupuestoId: string): Promise<RenglonConVigente[]> {
    return Promise.all(this.de(presupuestoId).map((renglon) => this.conVigente(renglon)));
  }

  private uno(presupuestoId: string, renglonId: string): Renglon | undefined {
    return this.de(presupuestoId).find((renglon) => renglon.id.valor === renglonId);
  }

  async buscar(presupuestoId: string, renglonId: string) {
    const renglon = this.uno(presupuestoId, renglonId);
    return renglon ? this.conVigente(renglon) : null;
  }

  async contar(presupuestoId: string) {
    return this.de(presupuestoId).length;
  }

  async renglon(presupuestoId: string, renglonId: string) {
    const renglon = this.uno(presupuestoId, renglonId);
    return renglon ? this.leido(renglon) : null;
  }

  private readonly claves = new Map<string, string>();
  private readonly envios = new Map<string, string>();

  async huellaDeEnvio(clave: string) {
    return this.envios.get(clave) ?? null;
  }

  async huellaDeClave(clave: string) {
    return this.claves.get(clave) ?? null;
  }

  async agregarCambios(lineas: readonly LineaDeCambio[], { motivo, idempotencia }: DatosDelCambio) {
    if (idempotencia) this.claves.set(idempotencia.clave, idempotencia.huella);
    for (const { montoCentavos, ...linea } of lineas) {
      const marcas = { id: String(this.historial.length), creadoEn: new Date().toISOString(), creadoPor: null };
      this.historial.push({ ...linea, ...marcas, monto: deCentavos(montoCentavos), motivo });
    }
  }

  private async leido(renglon: Renglon): Promise<RenglonDto> {
    const { id, empresaId, presupuestoId, montoCentavos, ...datos } = renglon.instantanea();
    const rubro = await this.rubros.obtener(datos.rubroId);
    const montos = { monto: deCentavos(montoCentavos), montoVigente: deCentavos(this.vigente(renglon)) };
    return { ...datos, ...montos, id: id.valor, rubroNombre: rubro.nombre, mide: rubro.mide };
  }

  async renglones(presupuestoId: string): Promise<RenglonDto[]> {
    return Promise.all(this.de(presupuestoId).map((renglon) => this.leido(renglon)));
  }

  private aDto(presupuesto: Presupuesto): PresupuestoDto {
    const { id, empresaId, aprobadoEn, ...datos } = presupuesto.instantanea();
    return { ...datos, id: id.valor, aprobadoEn: aprobadoEn?.toISOString() ?? null };
  }

  async listar() {
    return [...this.presupuestos.values()].map((p) => this.aDto(p));
  }

  async obtener(presupuestoId: string) {
    const presupuesto = this.presupuestos.get(presupuestoId);
    if (!presupuesto) throw new RecursoNoEncontrado('El presupuesto');
    return { ...this.aDto(presupuesto), renglones: await this.renglones(presupuestoId) };
  }

  async cambios() {
    return this.historial;
  }
}
