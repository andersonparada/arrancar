/** VISTA-96-E: la venta de Ventas y cobros y su factura del Libro son el mismo respaldo de una venta de ganado. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  CARTERA,
  LIBRO_DE_VENTAS as LIBRO,
  porLibro,
  prepararRespaldos,
  VENTAS_DE_GANADO as VENTAS,
  type Respaldos,
} from './soporte/escenario-de-respaldos-de-ganado.js';
import { anularFactura } from './ventas-ligadas.soporte.js';

const entorno = usarEntornoApi();
let r: Respaldos;
let e: Respaldos['e'];
let ventaDeGanado: Respaldos['ventaDeGanado'];
let ventaAnotada: Respaldos['ventaAnotada'];
let registrarSuFactura: Respaldos['registrarSuFactura'];
let facturaDelDia: Respaldos['facturaDelDia'];
let ligar: Respaldos['ligar'];
let ligada: Respaldos['ligada'];
let ocupado: Respaldos['ocupado'];
let ofrecidos: Respaldos['ofrecidos'];

beforeAll(async () => {
  r = await prepararRespaldos(entorno, 'ganventaysufactura');
  ({ e, ventaDeGanado, ventaAnotada, registrarSuFactura, facturaDelDia, ligar, ligada, ocupado, ofrecidos } = r);
});

describe('la venta y su factura anotada con «Registrar su factura»', () => {
  it('ligada la factura, su venta no se ofrece ni se acepta; al soltarla queda libre', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    const factura = await registrarSuFactura(venta.id);
    expect(await ofrecidos(b, CARTERA)).toContain(venta.id);
    await ligada(a, factura);

    expect(await ofrecidos(b, CARTERA)).not.toContain(venta.id);
    await ocupado(b, venta.porCartera);
    await ligada(a, venta.porCartera);
    await e.cuenta.propietario.delete(`${VENTAS}/${a}/documento`);
    await ligada(b, venta.porCartera);
  });

  it('ligada la venta, su factura no se ofrece ni se acepta, y la tarjeta dice la factura', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    const factura = await registrarSuFactura(venta.id);
    await ligada(a, venta.porCartera);

    expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
    expect(await ocupado(b, factura)).toContain('regístrelas como una sola');
    const ficha = await e.cuenta.propietario.get(`${VENTAS}/${a}`);
    expect(ficha.cuerpo.documentoLigado).toMatchObject({ factura: factura.numero });
  });

  it('la venta ligada antes de tener factura también la cubre cuando se registra', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    await ligada(a, venta.porCartera);
    const factura = await registrarSuFactura(venta.id);

    expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
    await ocupado(b, factura);
  });

  it('dos personas a la vez, una con la venta y otra con la factura: solo entra una', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    const factura = await registrarSuFactura(venta.id);

    const respuestas = await Promise.all([ligar(a, venta.porCartera), ligar(b, factura)]);

    expect(respuestas.filter((respuesta) => respuesta.estado === 200)).toHaveLength(1);
    const rechazada = respuestas.find((respuesta) => respuesta.estado !== 200);
    expect(rechazada?.cuerpo.error.codigo).toBe('documento_de_venta_ya_ligado');
  });
});

describe('la factura que cubre varias ventas', () => {
  it('ligada una de sus ventas, la otra sí y la factura no; anulada la factura, la otra sigue suya', async () => {
    const [a, b, c] = [await ventaDeGanado(), await ventaDeGanado(), await ventaDeGanado()];
    const [uno, dos] = [await ventaAnotada(), await ventaAnotada()];
    const factura = await facturaDelDia([uno, dos]);
    await ligada(a, uno.porCartera);

    expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
    expect(await ofrecidos(b, CARTERA)).toContain(dos.id);
    expect(await ofrecidos(b, CARTERA)).not.toContain(uno.id);
    await ocupado(b, factura);
    await ocupado(b, uno.porCartera);
    await ligada(b, dos.porCartera);
    await ocupado(c, factura);
    expect((await anularFactura(e, factura.id)).estado).toBe(200);
    await ocupado(c, dos.porCartera);
  });

  it.each(['antes', 'después'])(
    'ligadas %s de registrar la factura, dos de sus ventas quedan las dos',
    async (cuando) => {
      const [a, b, c] = [await ventaDeGanado(), await ventaDeGanado(), await ventaDeGanado()];
      const [uno, dos] = [await ventaAnotada(), await ventaAnotada()];
      const ligarLasDos = async () => {
        await ligada(a, uno.porCartera);
        await ligada(b, dos.porCartera);
      };
      if (cuando === 'antes') await ligarLasDos();
      const factura = await facturaDelDia([uno, dos]);
      if (cuando === 'después') await ligarLasDos();

      await ocupado(c, factura);
    },
  );

  it('dos personas a la vez con dos ventas de la misma factura: entran las dos', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const [uno, dos] = [await ventaAnotada(), await ventaAnotada()];
    await facturaDelDia([uno, dos]);

    const respuestas = await Promise.all([ligar(a, uno.porCartera), ligar(b, dos.porCartera)]);

    expect(respuestas.map((respuesta) => respuesta.estado)).toEqual([200, 200]);
  });

  it('dos personas a la vez, una con la factura y otra con una de sus ventas: entra una', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const [uno, dos] = [await ventaAnotada(), await ventaAnotada()];
    const factura = await facturaDelDia([uno, dos]);

    const respuestas = await Promise.all([ligar(a, factura), ligar(b, dos.porCartera)]);

    expect(respuestas.filter((respuesta) => respuesta.estado === 200)).toHaveLength(1);
    const rechazada = respuestas.find((respuesta) => respuesta.estado !== 200);
    expect(rechazada?.cuerpo.error.codigo).toBe('documento_de_venta_ya_ligado');
  });

  it('ligada la factura, ninguna de sus ventas', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const [uno, dos] = [await ventaAnotada(), await ventaAnotada()];
    await ligada(a, await facturaDelDia([uno, dos]));

    await ocupado(b, uno.porCartera);
    await ocupado(b, dos.porCartera);
  });
});

describe('lo que no quita la protección', () => {
  it('con Ventas y cobros apagado, la factura de la venta ligada sigue ocupada', async () => {
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado()];
    const venta = await ventaAnotada();
    await ligada(a, venta.porCartera);
    const factura = await registrarSuFactura(venta.id);
    const clave = [e.cuenta.cuentaId, CARTERA];
    await comoPropietario('delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = $2', clave);
    try {
      expect(await ofrecidos(b, LIBRO)).not.toContain(factura.referencia);
      expect(await ocupado(b, factura)).not.toContain('Ventas y cobros');
    } finally {
      await comoPropietario('insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, $2)', clave);
    }
  });

  it('la otra venta de ganado es de una finca que no se ve: se rechaza sin decir cuál', async () => {
    const otraFinca = await crearLocalidadDePrueba(e.cuenta.propietario, 'VF-2');
    const [a, b] = [await ventaDeGanado(), await ventaDeGanado(otraFinca)];
    const venta = await ventaAnotada();
    await ligada(a, venta.porCartera);
    const factura = await registrarSuFactura(venta.id);
    // La persona que ya entró: otro inicio de sesión pasa el límite de diez por minuto del archivo.
    const capataz = e.sinTranscribir;
    const { id } = (await capataz.get('/api/sesion')).cuerpo.usuario;
    await comoPropietario(
      `insert into core.rol_permisos (rol_id, permiso)
       select rol_id, 'ganaderia.ventas.ligar' from core.usuario_roles where usuario_id = $1`,
      [id],
    );
    await comoPropietario(
      'insert into empresas.accesos_a_localidades (empresa_id, usuario_id, localidad_id) values ($1, $2, $3)',
      [e.cuenta.empresaId, id, otraFinca],
    );

    const respuesta = await capataz.post(`${VENTAS}/${b}/documento`, porLibro(factura.referencia));

    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'documento_de_venta_ya_ligado',
      mensaje: expect.stringMatching(/^El documento ya respalda otra venta de ganado\. .*Ventas y cobros/),
    });
    // Quien ve las dos fincas sabe cuál es, y no se le manda a juntarlas: el sistema no deja.
    const mensaje = await ocupado(b, porLibro(factura.referencia));
    expect(mensaje).toMatch(/la venta de ganado [0-9/]+\. Ligue cada una de las dos a su propia venta/);
  });
});
