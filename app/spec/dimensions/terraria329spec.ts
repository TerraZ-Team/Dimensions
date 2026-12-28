import Client from '../../dimensions/client.js';
import ClientPacketHandler from '../../dimensions/clientpackethandler.js';
import TerrariaServer from '../../dimensions/terrariaserver.js';
import TerrariaServerPacketHandler, { PacketSource } from '../../dimensions/terrariaserverpackethandler.js';

describe('Terraria329 join metadata', () => {
  function client(extensions = {}): Client {
    return {version: 'Terraria329', player: {id: 4}, globalHandlers: {extensions}} as unknown as Client;
  }
  function frame(type: number, payload: number[]) {
    const data = Buffer.from([0, 0, type, ...payload]);
    data.writeUInt16LE(data.length, 0);
    return {packetType: type, data};
  }

  it('only forwards well-framed platform reports for the current slot', () => {
    const handler = new ClientPacketHandler();
    for (const payload of [[4, 0, 0, 0], [4, 5, 1, 65, 1, 66, 0], [4, 6, 128, 1, ...Array(128).fill(65), 0]]) {
      const packet = frame(164, payload);
      expect(handler.handlePacket(client(), packet)).toBe(packet.data);
    }
    for (const bad of [[3, 0, 0, 0], [4, 5, 0, 0], [4, 1, 128, 128, 128, 0], [4, 6, 5, 0], [4, 0, 0, 1, 0]]) {
      expect(handler.handlePacket(client(), frame(164, bad))).toBeNull();
    }
  });

  it('preserves extension cancellation on platform reports', () => {
    const block = {handlePacket: () => true};
    const handler = new ClientPacketHandler();
    for (const key of ['priorPacketHandlers', 'postPacketHandlers']) {
      const viewer = client({test: {[key]: {clientHandler: block}}});
      expect(handler.handlePacket(viewer, frame(164, [4, 0, 0, 0]))).toBeNull();
    }
  });

  it('relays server metadata and creative settings unchanged without parsing them as bestiary data', () => {
    const handler = new TerrariaServerPacketHandler();
    const server = {client: client()} as TerrariaServer;
    for (const packet of [frame(163, [1, 0, 0, 0]), frame(82, [6, 0, 13, 0, 0]), frame(82, [10, 0, 0, 1, 0, 0])]) {
      expect(handler.handlePacket(server, packet, PacketSource.TerrariaServer)).toBe(packet.data);
    }
  });
});
