# CFS-C CAN Buffer-Cutter Timeout Stabilizer (prevents false FS5007 under CPU load)
import logging

MIN_CAN_TIMEOUT = 0.35

class CanCutterStabilizer:
    def __init__(self, config):
        self.printer = config.get_printer()
        self.min_timeout = config.getfloat("min_timeout", MIN_CAN_TIMEOUT, minval=0.1, maxval=2.0)
        self._patch_serial_can()

    def _patch_serial_can(self):
        try:
            import serial_can
        except Exception as e:
            logging.warning("can_cutter_stabilizer: serial_can not available: %s", e)
            return

        min_to = self.min_timeout

        if hasattr(serial_can, "SerialhdlCan") and not getattr(serial_can.SerialhdlCan, "_k1c_stabilized", False):
            orig_send = serial_can.SerialhdlCan.can_send_with_resp
            def wrapped_can_send_with_resp(self_hdl, data, timeout, retries_en=True):
                eff_to = max(float(timeout or 0.0), min_to)
                return orig_send(self_hdl, data, eff_to, retries_en=True)
            serial_can.SerialhdlCan.can_send_with_resp = wrapped_can_send_with_resp
            serial_can.SerialhdlCan._k1c_stabilized = True

        if hasattr(serial_can, "SerialCanManager") and not getattr(serial_can.SerialCanManager, "_k1c_stabilized", False):
            orig_mgr_send = serial_can.SerialCanManager.cmd_send_data_with_response
            def wrapped_cmd_send(self_mgr, data, timeout):
                eff_to = max(float(timeout or 0.0), min_to)
                return orig_mgr_send(self_mgr, data, eff_to)
            serial_can.SerialCanManager.cmd_send_data_with_response = wrapped_cmd_send
            serial_can.SerialCanManager._k1c_stabilized = True

        logging.info("can_cutter_stabilizer: active (min_timeout=%.2fs)", min_to)

def load_config(config):
    return CanCutterStabilizer(config)
