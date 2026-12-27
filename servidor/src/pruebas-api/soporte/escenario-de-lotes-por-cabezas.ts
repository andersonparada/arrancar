import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { obtenerRegistroModulos } from '../../modulos/core/modulos-sistema/registro-global.js';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { crearLocalidadDePrueba } from './escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';

export const LOTES = '/api/ganaderia/lotes';
const CLAVE_DE_ESPECIES = '/api/configuracion/ganaderia.especies.habilitadas';

/** Una cuenta con ovejas y cabras habilitadas, dos fincas y ayudantes para lotes por cabezas. */
export class EscenarioDeLotesPorCabezas {
  cuenta!: CuentaDePrueba;
  finca = '';
  otraFinca = '';
  private contador = 0;

  constructor(private readonly entorno: EntornoApi) {}

  get propietario(): ClienteApi {
    return this.cuenta.propietario;
  }

  async preparar(nombre: string, usuario: string): Promise<void> {
    const modulos = ['terceros', 'parcelas', 'ganaderia'];
    this.cuenta = await darDeAltaCuenta(this.entorno, { nombre, usuario, modulos });
    this.finca = await crearLocalidadDePrueba(this.propietario, `${usuario.slice(-6)}-A`);
    this.otraFinca = await crearLocalidadDePrueba(this.propietario, `${usuario.slice(-6)}-B`);
    await this.entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: this.cuenta.empresaId });
    const valor = ['bovino', 'ovino', 'caprino'];
    const puesto = await this.entorno.soporte.put(CLAVE_DE_ESPECIES, { nivel: 'empresa', valor });
    expect(puesto.estado).toBeLessThan(300);
  }

  /**
   * Las acciones de lotes por cabezas siguen en preparación (no se ofrecen a ningún rol). Para probar sus rutas, las
   * publica en el registro de esta corrida.
   */
  publicarPermisos(): void {
    for (const modulo of obtenerRegistroModulos().listar())
      for (const permiso of modulo.permisos) if (permiso.enPreparacion) permiso.enPreparacion = false;
  }

  datosDeLote(cambios: Record<string, unknown> = {}): Record<string, unknown> {
    const codigo = `LC-${++this.contador}`;
    return {
      codigo,
      nombre: codigo,
      localidadId: this.finca,
      especie: 'ovino',
      finalidad: 'engorde',
      fechaDeInicio: '2026-01-01',
      manejo: 'por_cabezas',
      ...cambios,
    };
  }

  async lote(cambios: Record<string, unknown> = {}): Promise<string> {
    const creado = await this.propietario.post(LOTES, this.datosDeLote(cambios));
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    return creado.cuerpo.id as string;
  }

  /** Entrada de cabezas por la API, con su clave de captura. */
  async entrada(loteId: string, cambios: Record<string, unknown> = {}) {
    return this.propietario.post(`${LOTES}/${loteId}/entradas`, {
      tipo: 'alta_inicial',
      fecha: '2026-02-01',
      categoria: 'oveja',
      cabezas: 10,
      claveDeCaptura: randomUUID(),
      ...cambios,
    });
  }
}
