import 'package:bdapi4all/bdapi4all.dart';
import 'package:flutter/material.dart';

/// Division → district → upazila picker backed by BDApi4All.
/// Add `bdapi4all` (packages/dart-sdk) to pubspec.yaml.
class AddressPicker extends StatefulWidget {
  const AddressPicker({super.key, this.bengali = false, this.onChanged});
  final bool bengali;
  final ValueChanged<Map<String, Map<String, dynamic>?>>? onChanged;

  @override
  State<AddressPicker> createState() => _AddressPickerState();
}

class _AddressPickerState extends State<AddressPicker> {
  final _client = BdApiClient();
  List<Map<String, dynamic>> _divisions = [], _districts = [], _upazilas = [];
  Map<String, dynamic>? _division, _district, _upazila;

  @override
  void initState() {
    super.initState();
    _load('/divisions', {}).then((items) => setState(() => _divisions = items));
  }

  Future<List<Map<String, dynamic>>> _load(String path, Map<String, String> query) async =>
      ((await _client.get(path, {...query, 'limit': '100'})) as List).cast<Map<String, dynamic>>();

  String _label(Map<String, dynamic> place) => (widget.bengali ? place['name_bn'] : place['name_en']) as String;

  Widget _dropdown(String hint, List<Map<String, dynamic>> items, Map<String, dynamic>? value, ValueChanged<Map<String, dynamic>?> onChanged) =>
      DropdownButton<Map<String, dynamic>>(
        isExpanded: true,
        hint: Text(hint),
        value: value,
        items: [for (final item in items) DropdownMenuItem(value: item, child: Text(_label(item)))],
        onChanged: items.isEmpty ? null : onChanged,
      );

  void _emit() => widget.onChanged?.call({'division': _division, 'district': _district, 'upazila': _upazila});

  @override
  Widget build(BuildContext context) => Column(children: [
        _dropdown(widget.bengali ? 'বিভাগ' : 'Division', _divisions, _division, (value) async {
          setState(() { _division = value; _district = null; _upazila = null; _districts = []; _upazilas = []; });
          if (value != null) { final items = await _load('/districts', {'division_id': '${value['id']}'}); setState(() => _districts = items); }
          _emit();
        }),
        _dropdown(widget.bengali ? 'জেলা' : 'District', _districts, _district, (value) async {
          setState(() { _district = value; _upazila = null; _upazilas = []; });
          if (value != null) { final items = await _load('/upazilas', {'district_id': '${value['id']}'}); setState(() => _upazilas = items); }
          _emit();
        }),
        _dropdown(widget.bengali ? 'উপজেলা' : 'Upazila', _upazilas, _upazila, (value) { setState(() => _upazila = value); _emit(); }),
      ]);

  @override
  void dispose() {
    _client.close();
    super.dispose();
  }
}
