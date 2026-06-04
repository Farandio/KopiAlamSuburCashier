import { Capacitor } from '@capacitor/core';
import { BluetoothSerial } from '@bintangf/capacitor-bluetooth-serial';

/**
 * Printer Service - Web Bluetooth, Native Bluetooth & USB for ESC/POS Thermal Printers
 * Supports common 58mm/80mm receipt printers
 */

class PrinterService {
  constructor() {
    this.device = null;
    this.characteristic = null;
    this.connectionType = null; // 'bluetooth' | 'usb' | null
    this.usbDevice = null;
    this.listeners = new Set();

    // Restore connection info from localStorage
    this._savedInfo = JSON.parse(localStorage.getItem('printer_info') || 'null');
    if (this._savedInfo && this._savedInfo.type === 'system') {
      this.connectionType = 'system';
    } else if (this._savedInfo && this._savedInfo.type === 'bluetooth-native') {
      this.connectionType = 'bluetooth-native';
      this.nativeAddress = this._savedInfo.address;
    }
  }

  isNativePlatform() {
    return Capacitor.isNativePlatform();
  }

  getPlatformName() {
    return Capacitor.getPlatform();
  }

  // Subscribe to status changes
  onStatusChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  _notify() {
    const status = this.getStatus();
    this.listeners.forEach(cb => cb(status));
  }

  getStatus() {
    if (this.connectionType === 'bluetooth' && this.characteristic) {
      return { connected: true, type: 'bluetooth', name: this.device?.name || 'Bluetooth Printer' };
    }
    if (this.connectionType === 'bluetooth-native' && this.nativeAddress) {
      return { connected: true, type: 'bluetooth', name: this._savedInfo?.name || 'Bluetooth Printer' };
    }
    if (this.connectionType === 'usb' && this.usbDevice) {
      return { connected: true, type: 'usb', name: this.usbDevice.productName || 'USB Printer' };
    }
    if (this.connectionType === 'system') {
      return { connected: true, type: 'system', name: 'Sistem Print Bawaan' };
    }
    return { connected: false, type: null, name: null };
  }

  isBluetoothSupported() {
    return !!navigator.bluetooth;
  }

  isUsbSupported() {
    return !!navigator.usb;
  }

  // ==================== BLUETOOTH NATIVE ====================
  async scanBluetooth() {
    if (!this.isNativePlatform()) throw new Error('Pemindaian native hanya didukung di Android/iOS');
    try {
      const result = await BluetoothSerial.scan();
      return result.devices || [];
    } catch (e) {
      throw new Error('Gagal memindai perangkat Bluetooth. Pastikan Bluetooth aktif dan izin telah diberikan.');
    }
  }

  async getPairedBluetooth() {
    if (!this.isNativePlatform()) return [];
    try {
      const result = await BluetoothSerial.getPairedDevices();
      return result.devices || [];
    } catch (e) {
      return [];
    }
  }

  async connectNativeBluetooth(address, name) {
    try {
      await BluetoothSerial.connect({ address });
      this.connectionType = 'bluetooth-native';
      this.nativeAddress = address;
      const info = {
        type: 'bluetooth-native',
        name: name || 'Bluetooth Printer',
        address: address
      };
      this._savedInfo = info;
      localStorage.setItem('printer_info', JSON.stringify(info));
      this._notify();
      return this.getStatus();
    } catch (e) {
      throw new Error('Gagal menghubungkan ke perangkat');
    }
  }

  // ==================== BLUETOOTH WEB ====================
  async connectBluetooth() {
    if (this.isNativePlatform()) {
      throw new Error('Gunakan connectNativeBluetooth di platform Native');
    }

    if (!navigator.bluetooth) {
      throw new Error('Bluetooth tidak didukung di browser ini. Gunakan Chrome/Edge.');
    }

    try {
      // Request Bluetooth device - common thermal printer service UUIDs
      this.device = await navigator.bluetooth.requestDevice({
        filters: [
          { services: ['000018f0-0000-1000-8000-00805f9b34fb'] }, // Common thermal printer
          { namePrefix: 'BlueTooth Printer' },
          { namePrefix: 'Printer' },
          { namePrefix: 'BT-' },
          { namePrefix: 'RPP' },
          { namePrefix: 'MPT' },
          { namePrefix: 'PT-' },
        ],
        optionalServices: [
          '000018f0-0000-1000-8000-00805f9b34fb',
          '0000ff00-0000-1000-8000-00805f9b34fb',
          '49535343-fe7d-4ae5-8fa9-9fafd205e455',
          'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
        ]
      });

      // Connect to GATT server
      const server = await this.device.gatt.connect();

      // Try known services for thermal printers
      const serviceUUIDs = [
        '000018f0-0000-1000-8000-00805f9b34fb',
        '0000ff00-0000-1000-8000-00805f9b34fb',
        '49535343-fe7d-4ae5-8fa9-9fafd205e455',
        'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
      ];

      let service = null;
      for (const uuid of serviceUUIDs) {
        try {
          service = await server.getPrimaryService(uuid);
          break;
        } catch (e) { /* try next */ }
      }

      if (!service) {
        // Try getting all services
        const services = await server.getPrimaryServices();
        if (services.length > 0) service = services[0];
      }

      if (!service) throw new Error('Tidak dapat menemukan layanan printer');

      // Find writable characteristic
      const characteristics = await service.getCharacteristics();
      this.characteristic = characteristics.find(c =>
        c.properties.write || c.properties.writeWithoutResponse
      );

      if (!this.characteristic) throw new Error('Tidak dapat menemukan karakteristik tulis');

      this.connectionType = 'bluetooth';

      // Save printer info
      localStorage.setItem('printer_info', JSON.stringify({
        type: 'bluetooth',
        name: this.device.name || 'Bluetooth Printer'
      }));

      // Listen for disconnection
      this.device.addEventListener('gattserverdisconnected', () => {
        this.connectionType = null;
        this.characteristic = null;
        this._notify();
      });

      this._notify();
      return this.getStatus();
    } catch (err) {
      if (err.name === 'NotFoundError') {
        throw new Error('Tidak ada printer yang dipilih');
      }
      throw err;
    }
  }

  // ==================== SYSTEM ====================
  connectSystem() {
    this.connectionType = 'system';
    localStorage.setItem('printer_info', JSON.stringify({
      type: 'system',
      name: 'Sistem Print Bawaan'
    }));
    this._notify();
    return this.getStatus();
  }

  // ==================== USB ====================
  async connectUsb() {
    if (!navigator.usb) {
      throw new Error('Web USB tidak didukung di browser ini. Gunakan Chrome/Edge.');
    }

    try {
      this.usbDevice = await navigator.usb.requestDevice({
        filters: [] // Show all USB devices
      });

      await this.usbDevice.open();

      // Select configuration and claim interface
      if (this.usbDevice.configuration === null) {
        await this.usbDevice.selectConfiguration(1);
      }

      // Try to claim the first interface
      const iface = this.usbDevice.configuration.interfaces[0];
      await this.usbDevice.claimInterface(iface.interfaceNumber);

      this.connectionType = 'usb';

      localStorage.setItem('printer_info', JSON.stringify({
        type: 'usb',
        name: this.usbDevice.productName || 'USB Printer'
      }));

      this._notify();
      return this.getStatus();
    } catch (err) {
      if (err.name === 'NotFoundError') {
        throw new Error('Tidak ada printer USB yang dipilih');
      }
      throw err;
    }
  }

  // ==================== DISCONNECT ====================
  async disconnect() {
    try {
      if (this.connectionType === 'bluetooth' && this.device?.gatt?.connected) {
        this.device.gatt.disconnect();
      }
      if (this.connectionType === 'bluetooth-native' && this.nativeAddress) {
        await BluetoothSerial.disconnect({ address: this.nativeAddress });
      }
      if (this.connectionType === 'usb' && this.usbDevice) {
        await this.usbDevice.close();
      }
    } catch (e) { /* ignore */ }

    this.device = null;
    this.characteristic = null;
    this.usbDevice = null;
    this.connectionType = null;
    this.nativeAddress = null;
    this._savedInfo = null;
    localStorage.removeItem('printer_info');
    this._notify();
  }

  // ==================== PRINT ====================
  async printRaw(data) {
    if (this.connectionType === 'system') {
      this.printViaBrowser();
      return;
    }

    if (this.connectionType === 'bluetooth-native' && this.nativeAddress) {
      // BluetoothSerial on Android expects raw string for bytes, or array of bytes depending on fork.
      // Usually converting Uint8Array to string via fromCharCode works if we don't mess up encoding, 
      // but if the plugin takes string, it will be UTF-8 encoded by default in Java which might corrupt ESC/POS.
      // We will map byte array to string using fromCharCode.
      let str = "";
      for (let i = 0; i < data.length; i++) {
        str += String.fromCharCode(data[i]);
      }
      try {
        await BluetoothSerial.write({ address: this.nativeAddress, value: str });
      } catch (e) {
        throw new Error('Gagal mencetak ke printer Bluetooth');
      }
      return;
    }

    if (this.connectionType === 'bluetooth' && this.characteristic) {
      // Bluetooth has a max write size, chunk it
      const chunkSize = 100;
      for (let i = 0; i < data.length; i += chunkSize) {
        const chunk = data.slice(i, i + chunkSize);
        if (this.characteristic.properties.writeWithoutResponse) {
          await this.characteristic.writeValueWithoutResponse(chunk);
        } else {
          await this.characteristic.writeValueWithResponse(chunk);
        }
        await new Promise(r => setTimeout(r, 50));
      }
    } else if (this.connectionType === 'usb' && this.usbDevice) {
      const iface = this.usbDevice.configuration.interfaces[0];
      const endpoint = iface.alternate.endpoints.find(e => e.direction === 'out');
      if (endpoint) {
        await this.usbDevice.transferOut(endpoint.endpointNumber, data);
      }
    } else {
      throw new Error('Printer tidak terhubung');
    }
  }

  // ESC/POS commands helper
  async printTestPage() {
    if (this.connectionType === 'system') {
      this.printViaBrowser();
      return;
    }

    const encoder = new TextEncoder();
    const ESC = 0x1B;
    const GS = 0x1D;

    const commands = new Uint8Array([
      ESC, 0x40,        // Initialize printer
      ESC, 0x61, 0x01,  // Center align
      ESC, 0x45, 0x01,  // Bold on
      ...encoder.encode('=== TEST PRINT ===\n'),
      ESC, 0x45, 0x00,  // Bold off
      ...encoder.encode('Printer terhubung!\n'),
      ...encoder.encode('Kopi Alam Subur POS\n'),
      ...encoder.encode('-------------------\n'),
      ...encoder.encode(new Date().toLocaleString('id-ID') + '\n'),
      ...encoder.encode('\n\n\n'),
      GS, 0x56, 0x00,   // Full cut
    ]);

    await this.printRaw(commands);
  }

  // Fallback: use browser print dialog
  printViaBrowser() {
    window.print();
  }
}

export default new PrinterService();
