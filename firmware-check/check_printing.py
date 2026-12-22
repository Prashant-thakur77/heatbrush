"""Stand-ins for two things the firmware cannot know without a printer.

Pressing "print": without a virtual SD card it thinks nothing is printing, and then it does not skip cancelled parts.
Heat: no sensor answers, so a heater here is as hot as it was asked to be. The U1 heats two heads at a time and
keeps a third one waiting, and without this it would wait forever."""


class CheckPrinting:
    def __init__(self, config):
        self.printer = config.get_printer()
        self.printer.lookup_object("gcode").register_command("CHECK_PRINTING", self.start)
        self.printer.register_event_handler("klippy:connect", self.warm)

    def warm(self):
        for heater in self.printer.lookup_object("heaters").heaters.values():
            heater.set_temp = self.at_once(heater, heater.set_temp)

    @staticmethod
    def at_once(heater, set_temp):
        def hot(degrees):
            set_temp(degrees)  # still refuses a temperature out of range
            heater.last_temp = heater.smoothed_temp = degrees
        return hot

    def start(self, gcmd):
        self.printer.lookup_object("print_stats").state = "printing"


def load_config(config):
    return CheckPrinting(config)
