/**
 * Printer Service untuk Kasir
 * Mendukung Printer Thermal Iware via Bluetooth dan Kabel USB (via Web API / Android WebView)
 * Menggunakan protokol ESC/POS.
 */

// Konstanta ESC/POS Command
const ESC = 0x1B;
const GS = 0x1D;

const COMMANDS = {
  INIT: [ESC, 0x40], // Initialize printer
  ALIGN_LEFT: [ESC, 0x61, 0], // Align left
  ALIGN_CENTER: [ESC, 0x61, 1], // Align center
  ALIGN_RIGHT: [ESC, 0x61, 2], // Align right
  BOLD_ON: [ESC, 0x45, 1], // Bold text on
  BOLD_OFF: [ESC, 0x45, 0], // Bold text off
  NEW_LINE: [0x0A], // Print and feed line
  CUT_PAPER: [GS, 0x56, 0x41, 0x10], // Partial cut
  OPEN_DRAWER: [ESC, 0x70, 0x00, 0x19, 0xFA], // Kick cash drawer
};

// State koneksi
let bluetoothDevice = null;
let bluetoothCharacteristic = null;
let usbDevice = null;
let connectionType = null; // 'bluetooth' | 'usb' | null

export const printerService = {
  /**
   * Koneksi via Bluetooth
   */
  async connectBluetooth() {
    try {
      if (!navigator.bluetooth) {
        throw new Error("Web Bluetooth API tidak didukung di perangkat ini.");
      }

      bluetoothDevice = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2'] // UUID umum untuk printer thermal BLE
      });

      const server = await bluetoothDevice.gatt.connect();
      const services = await server.getPrimaryServices();
      
      // Mencari service & characteristic yang memiliki properties WRITE
      for (const service of services) {
        const characteristics = await service.getCharacteristics();
        for (const char of characteristics) {
          if (char.properties.write || char.properties.writeWithoutResponse) {
            bluetoothCharacteristic = char;
            connectionType = 'bluetooth';
            console.log("Terhubung ke printer Bluetooth:", bluetoothDevice.name);
            return true;
          }
        }
      }
      throw new Error("Tidak menemukan karakteristik untuk menulis data.");
    } catch (error) {
      console.error("Gagal konek Bluetooth:", error);
      throw error;
    }
  },

  /**
   * Koneksi via Kabel USB (OTG / PC)
   */
  async connectUSB() {
    try {
      if (!navigator.usb) {
        throw new Error("Web USB API tidak didukung di perangkat ini.");
      }

      // Request perangkat USB (Vendor ID printer thermal biasanya generic)
      usbDevice = await navigator.usb.requestDevice({ filters: [] });
      await usbDevice.open();
      if (usbDevice.configuration === null) {
        await usbDevice.selectConfiguration(1);
      }
      await usbDevice.claimInterface(0);
      connectionType = 'usb';
      console.log("Terhubung ke printer USB:", usbDevice.productName);
      return true;
    } catch (error) {
      console.error("Gagal konek USB:", error);
      throw error;
    }
  },

  /**
   * Helper untuk mengirim byte array ke printer aktif
   */
  async sendData(dataArray) {
    const data = new Uint8Array(dataArray);
    
    if (connectionType === 'bluetooth' && bluetoothCharacteristic) {
      // Bluetooth LE punya limit ukuran payload, kita bagi per 512 bytes jika perlu
      const maxChunk = 512;
      for (let i = 0; i < data.length; i += maxChunk) {
        const chunk = data.slice(i, i + maxChunk);
        if (bluetoothCharacteristic.properties.writeWithoutResponse) {
            await bluetoothCharacteristic.writeValueWithoutResponse(chunk);
        } else {
            await bluetoothCharacteristic.writeValue(chunk);
        }
      }
    } else if (connectionType === 'usb' && usbDevice) {
      // Transfer ke endpoint keluar (biasanya endpoint nomor 1, 2, atau 3)
      // Kita coba temukan endpoint keluarnya.
      let outEndpoint = null;
      for (const endpoint of usbDevice.configuration.interfaces[0].alternate.endpoints) {
        if (endpoint.direction === 'out') {
          outEndpoint = endpoint;
          break;
        }
      }
      if (outEndpoint) {
        await usbDevice.transferOut(outEndpoint.endpointNumber, data);
      } else {
        throw new Error("Tidak menemukan Out Endpoint pada USB.");
      }
    } else {
      throw new Error("Printer belum terhubung.");
    }
  },

  /**
   * Cetak Struk (Receipt)
   */
  async printReceipt(storeName, items, total, amountPaid, returnAmount) {
    let payload = [];

    // Initialize
    payload.push(...COMMANDS.INIT);
    
    // Header
    payload.push(...COMMANDS.ALIGN_CENTER);
    payload.push(...COMMANDS.BOLD_ON);
    this.addTextToPayload(payload, `${storeName}\n`);
    payload.push(...COMMANDS.BOLD_OFF);
    this.addTextToPayload(payload, "--------------------------------\n");
    
    // Items
    payload.push(...COMMANDS.ALIGN_LEFT);
    for (const item of items) {
      const name = item.name.substring(0, 20).padEnd(20, ' ');
      const qty = item.qty.toString().padStart(3, ' ');
      const price = item.price.toString().padStart(8, ' ');
      this.addTextToPayload(payload, `${name} ${qty}x ${price}\n`);
    }
    
    // Footer / Totals
    this.addTextToPayload(payload, "--------------------------------\n");
    payload.push(...COMMANDS.ALIGN_RIGHT);
    this.addTextToPayload(payload, `Total: Rp ${total}\n`);
    this.addTextToPayload(payload, `Tunai: Rp ${amountPaid}\n`);
    this.addTextToPayload(payload, `Kembali: Rp ${returnAmount}\n`);
    
    // Space and Cut
    payload.push(...COMMANDS.ALIGN_CENTER);
    this.addTextToPayload(payload, "\nTerima Kasih!\n");
    payload.push(...COMMANDS.NEW_LINE);
    payload.push(...COMMANDS.NEW_LINE);
    payload.push(...COMMANDS.NEW_LINE);
    
    payload.push(...COMMANDS.OPEN_DRAWER); // Buka laci
    payload.push(...COMMANDS.CUT_PAPER); // Potong kertas

    await this.sendData(payload);
  },

  /**
   * Utility convert string to bytes
   */
  addTextToPayload(payloadArray, text) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(text);
    for (let byte of bytes) {
      payloadArray.push(byte);
    }
  },
  
  disconnect() {
    if (connectionType === 'bluetooth' && bluetoothDevice && bluetoothDevice.gatt.connected) {
      bluetoothDevice.gatt.disconnect();
    }
    if (connectionType === 'usb' && usbDevice) {
      usbDevice.close();
    }
    connectionType = null;
    bluetoothDevice = null;
    bluetoothCharacteristic = null;
    usbDevice = null;
  }
};
