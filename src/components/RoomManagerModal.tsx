import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Building2,
  Plus,
  Edit2,
  Trash2,
  Check,
  Search,
  Layers,
  Users,
  Eye,
  EyeOff,
  ShieldAlert,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Projector,
  Tv,
} from 'lucide-react';
import { Room, RoomInput } from '../types/reservation';
import { isLabRoom, isStudioRoom, isSeminarRoom, isLectureRoom } from '../utils/roomFilter';
import { DEFAULT_BUILDING, DEFAULT_ROOM_CAPACITY, ROOM_TYPES } from '../constants/appConstants';

interface RoomManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  rooms: Room[];
  onAddRoom: (input: RoomInput) => Room;
  onUpdateRoom: (id: string, updates: Partial<RoomInput>) => boolean;
  onDeleteRoom: (id: string) => boolean;
}

export const RoomManagerModal: React.FC<RoomManagerModalProps> = ({
  isOpen,
  onClose,
  rooms,
  onAddRoom,
  onUpdateRoom,
  onDeleteRoom,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddingOpen, setIsAddingOpen] = useState(false);

  // New room form state
  const [newRoomName, setNewRoomName] = useState('');
  const [newBuilding, setNewBuilding] = useState(DEFAULT_BUILDING);
  const [newFloor, setNewFloor] = useState(1);
  const [newCapacity, setNewCapacity] = useState(DEFAULT_ROOM_CAPACITY);
  const [newType, setNewType] = useState<string>(ROOM_TYPES.LECTURE);
  const [newTagsStr, setNewTagsStr] = useState('');
  const [newIsVisible, setNewIsVisible] = useState(true);
  const [newIsBookable, setNewIsBookable] = useState(true);
  const [newHasProjector, setNewHasProjector] = useState(true);
  const [newHasTv, setNewHasTv] = useState(false);

  // Editing room state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editBuilding, setEditBuilding] = useState('');
  const [editFloor, setEditFloor] = useState(1);
  const [editCapacity, setEditCapacity] = useState(30);
  const [editType, setEditType] = useState('');
  const [editTagsStr, setEditTagsStr] = useState('');
  const [editIsVisible, setEditIsVisible] = useState(true);
  const [editIsBookable, setEditIsBookable] = useState(true);
  const [editHasProjector, setEditHasProjector] = useState(true);
  const [editHasTv, setEditHasTv] = useState(false);

  const handleStartEdit = (room: Room) => {
    setEditingId(room.id);
    setEditName(room.name);
    setEditBuilding(room.building);
    setEditFloor(room.floor);
    setEditCapacity(room.capacity);
    setEditType(room.type);
    setEditTagsStr(room.tags.join(', '));
    setEditIsVisible(room.isVisible !== false);
    setEditIsBookable(room.isBookable !== false);
    setEditHasProjector(room.hasProjector !== false);
    setEditHasTv(!!room.hasTv);
  };

  const handleSaveEdit = (id: string) => {
    if (!editName.trim()) return;
    const tags = editTagsStr
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    onUpdateRoom(id, {
      name: editName.trim(),
      building: editBuilding.trim(),
      floor: editFloor,
      capacity: editCapacity,
      type: editType.trim(),
      tags: tags.length > 0 ? tags : [`${editCapacity}석`, `${editFloor}층`],
      isVisible: editIsVisible,
      isBookable: editIsBookable,
      hasProjector: editHasProjector,
      hasTv: editHasTv,
    });
    setEditingId(null);
  };

  const handleCloseModal = () => {
    if (editingId) {
      handleSaveEdit(editingId);
    }
    onClose();
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;

    const tags = newTagsStr
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    onAddRoom({
      name: newRoomName.trim(),
      building: newBuilding.trim(),
      floor: newFloor,
      capacity: newCapacity,
      type: newType.trim(),
      tags: tags.length > 0 ? tags : undefined,
      isVisible: newIsVisible,
      isBookable: newIsBookable,
      hasProjector: newHasProjector,
      hasTv: newHasTv,
    });

    // Reset form
    setNewRoomName('');
    setNewFloor(1);
    setNewCapacity(30);
    setNewType('일반강의실');
    setNewTagsStr('');
    setNewIsVisible(true);
    setNewIsBookable(true);
    setNewHasProjector(true);
    setNewHasTv(false);
    setIsAddingOpen(false);
  };

  const handleDelete = (room: Room) => {
    if (window.confirm(`[${room.name}] 강의실을 정말 삭제하시겠습니까? (이 호실의 대관/수업 일정 표시에 영향을 줄 수 있습니다)`)) {
      onDeleteRoom(room.id);
    }
  };

  // Sorting state
  type SortField = 'name' | 'floor' | 'capacity' | 'type' | 'isVisible' | 'isBookable' | 'equipment';
  type SortOrder = 'asc' | 'desc';

  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const filteredRooms = rooms.filter(r => {
    if (!searchQuery.trim()) return true;
    const raw = searchQuery.trim().toLowerCase();
    const cleanRoom = raw.replace(/(호|실)$/, '').trim();

    // Smart Category Synonym Matching
    const isLabQuery =
      raw.includes('전산') ||
      raw.includes('컴퓨터') ||
      raw.includes('cad') ||
      raw.includes('캐드') ||
      raw.includes('컴실') ||
      raw.includes('실습');
    if (isLabQuery && isLabRoom(r)) return true;

    const isStudioQuery =
      raw.includes('설계') ||
      raw.includes('스튜디오') ||
      raw.includes('studio');
    if (isStudioQuery && isStudioRoom(r)) return true;

    const isSeminarQuery =
      raw.includes('세미나') ||
      raw.includes('연구') ||
      raw.includes('yb') ||
      raw.includes('영배');
    if (isSeminarQuery && isSeminarRoom(r)) return true;

    const isLectureQuery =
      raw.includes('일반강의') ||
      raw === '강의실' ||
      raw === '강의';
    if (isLectureQuery && isLectureRoom(r)) return true;

    return (
      r.name.toLowerCase().includes(raw) ||
      (cleanRoom && r.name.toLowerCase().includes(cleanRoom)) ||
      r.building.toLowerCase().includes(raw) ||
      r.type.toLowerCase().includes(raw) ||
      r.tags.some(t => t.toLowerCase().includes(raw)) ||
      (raw.includes('층') && `${r.floor}층`.includes(raw))
    );
  });

  const sortedRooms = [...filteredRooms].sort((a, b) => {
    let cmp = 0;
    switch (sortField) {
      case 'name':
        // Natural alphanumeric sort (e.g., 106, 109, 110, 110-1, 122-1, 201, 205, 212, 306, 311, 321)
        cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        break;
      case 'floor':
        cmp = a.floor - b.floor;
        if (cmp === 0) {
          cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        }
        break;
      case 'capacity':
        cmp = a.capacity - b.capacity;
        if (cmp === 0) {
          cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        }
        break;
      case 'type':
        cmp = a.type.localeCompare(b.type, 'ko');
        if (cmp === 0) {
          cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        }
        break;
      case 'isVisible': {
        const aVal = a.isVisible !== false ? 1 : 0;
        const bVal = b.isVisible !== false ? 1 : 0;
        cmp = aVal - bVal;
        if (cmp === 0) {
          cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        }
        break;
      }
      case 'isBookable': {
        const aVal = a.isBookable !== false ? 1 : 0;
        const bVal = b.isBookable !== false ? 1 : 0;
        cmp = aVal - bVal;
        if (cmp === 0) {
          cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        }
        break;
      }
      case 'equipment': {
        const aVal = (a.hasProjector !== false ? 2 : 0) + (a.hasTv ? 1 : 0);
        const bVal = (b.hasProjector !== false ? 2 : 0) + (b.hasTv ? 1 : 0);
        cmp = aVal - bVal;
        if (cmp === 0) {
          cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
        }
        break;
      }
      default:
        cmp = 0;
    }
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="w-3 h-3 text-black/25 group-hover/th:text-black/60 inline-block ml-1 transition-colors" />
      );
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#0071E3] inline-block ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#0071E3] inline-block ml-1" />
    );
  };

  const visibleCount = rooms.filter(r => r.isVisible !== false).length;
  const hiddenCount = rooms.filter(r => r.isVisible === false).length;
  const nonBookableCount = rooms.filter(r => r.isBookable === false).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="room-manager-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={handleCloseModal}
            className="fixed inset-0 bg-black/40"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative w-full max-w-5xl bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col max-h-[90vh] z-10 p-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-black/[0.06] shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-50 text-[#0071E3]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[18px] font-bold text-[#1D1D1F] tracking-tight">
                    강의실 관리
                  </h2>
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    전체 호실 목록, <strong>시간표 뷰 상시 표시 여부</strong> 및 <strong>대관 가능 여부</strong>를 설정하고 호실별 정렬을 지원합니다.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsAddingOpen(!isAddingOpen)}
                  className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0071E3] text-white text-[12px] font-semibold hover:bg-[#0077ED] shadow-apple-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>새 강의실 추가</span>
                </button>

                <button
                  onClick={handleCloseModal}
                  className="apple-pressable p-2 rounded-full hover:bg-black/[0.05] text-[#86868B] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="my-3 px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.05] flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#6E6E73] shrink-0">
              <div className="flex items-center gap-3 flex-wrap">
                <span>전체 호실: <strong className="text-[#1D1D1F]">{rooms.length}개</strong></span>
                <span>•</span>
                <span className="text-[#0071E3] flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  뷰 상시 노출: <strong>{visibleCount}개</strong>
                </span>
                <span>•</span>
                <span className="text-gray-500 flex items-center gap-1">
                  <EyeOff className="w-3.5 h-3.5" />
                  뷰 숨김: <strong>{hiddenCount}개</strong>
                </span>
                <span>•</span>
                <span className="text-rose-600 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  대관 불가: <strong>{nonBookableCount}개</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    rooms.forEach(r => {
                      if (r.isBookable === false) {
                        onUpdateRoom(r.id, { isVisible: false });
                      }
                    });
                  }}
                  className="apple-pressable text-[11.5px] font-medium px-2.5 py-1 rounded-lg bg-white border border-black/[0.08] hover:bg-black/[0.02] text-[#1D1D1F] shadow-sm"
                  title="대관 불가로 설정된 호실들을 시간표 매트릭스 뷰에서 한 번에 숨깁니다."
                >
                  대관 불가 호실 뷰 일괄 숨김
                </button>
                <button
                  onClick={() => {
                    rooms.forEach(r => onUpdateRoom(r.id, { isVisible: true }));
                  }}
                  className="apple-pressable text-[11.5px] font-medium px-2.5 py-1 rounded-lg bg-white border border-black/[0.08] hover:bg-black/[0.02] text-[#1D1D1F] shadow-sm"
                  title="모든 호실을 시간표 매트릭스 뷰에 표시합니다."
                >
                  모든 호실 뷰 표시
                </button>
              </div>
            </div>

            <AnimatePresence>
              {isAddingOpen && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleCreateRoom}
                  className="mb-3.5 p-4 rounded-2xl bg-[#0071E3]/5 border border-[#0071E3]/20 space-y-3 overflow-hidden shrink-0"
                >
                  <div className="font-bold text-[13px] text-[#0071E3] flex items-center gap-1.5">
                    <Plus className="w-4 h-4" /> 새 강의실 / 설계실 등록
                  </div>

                  <div className="grid grid-cols-4 gap-3 text-[12px]">
                    <div>
                      <label className="block font-semibold text-[#6E6E73] mb-1">호실명 (필수)</label>
                      <input
                        type="text"
                        required
                        placeholder="예: 122-1 또는 205"
                        value={newRoomName}
                        onChange={e => setNewRoomName(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#6E6E73] mb-1">건물명</label>
                      <input
                        type="text"
                        value={newBuilding}
                        onChange={e => setNewBuilding(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#6E6E73] mb-1">층수 (Floor)</label>
                      <select
                        value={newFloor}
                        onChange={e => setNewFloor(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      >
                        {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}층</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-[#6E6E73] mb-1">수용인원 (석)</label>
                      <input
                        type="number"
                        value={newCapacity}
                        onChange={e => setNewCapacity(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[12px]">
                    <div>
                      <label className="block font-semibold text-[#6E6E73] mb-1">호실 유형</label>
                      <select
                        value={newType}
                        onChange={e => setNewType(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      >
                        <option value="일반강의실">일반강의실</option>
                        <option value="컴퓨터실습실">컴퓨터실습실 (전산/CAD)</option>
                        <option value="대형강의실">대형강의실 (계단식)</option>
                        <option value="중대형강의실">중대형강의실</option>
                        <option value="연구/세미나실">연구/세미나실</option>
                        <option value="설계실">설계실</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-[#6E6E73] mb-1">검색 태그 (쉼표로 구분)</label>
                      <input
                        type="text"
                        placeholder="예: 전산실, CAD실"
                        value={newTagsStr}
                        onChange={e => setNewTagsStr(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-2.5 rounded-xl bg-white border border-black/[0.08] text-[12px]">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newIsVisible}
                        onChange={e => setNewIsVisible(e.target.checked)}
                        className="w-4 h-4 rounded text-[#0071E3] focus:ring-0 cursor-pointer"
                      />
                      <span className="font-semibold text-[#1D1D1F]">뷰 상시 노출</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newIsBookable}
                        onChange={e => setNewIsBookable(e.target.checked)}
                        className="w-4 h-4 rounded text-[#0071E3] focus:ring-0 cursor-pointer"
                      />
                      <span className="font-semibold text-[#1D1D1F]">대관 신청 가능</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newHasProjector}
                        onChange={e => setNewHasProjector(e.target.checked)}
                        className="w-4 h-4 rounded text-[#0071E3] focus:ring-0 cursor-pointer"
                      />
                      <span className="font-semibold text-[#1D1D1F] flex items-center gap-1">
                        <Projector className="w-3.5 h-3.5 text-[#0071E3]" /> 빔프로젝터
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newHasTv}
                        onChange={e => setNewHasTv(e.target.checked)}
                        className="w-4 h-4 rounded text-[#0071E3] focus:ring-0 cursor-pointer"
                      />
                      <span className="font-semibold text-[#1D1D1F] flex items-center gap-1">
                        <Tv className="w-3.5 h-3.5 text-purple-600" /> TV/디스플레이
                      </span>
                    </label>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddingOpen(false)}
                      className="apple-pressable px-3 py-1.5 rounded-lg text-[12px] font-medium text-[#6E6E73] hover:bg-black/5"
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      className="apple-pressable px-4 py-1.5 rounded-lg bg-[#0071E3] text-white text-[12px] font-semibold hover:bg-[#0077ED]"
                    >
                      강의실 등록하기
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            <div className="mb-2.5 flex items-center justify-between gap-3 shrink-0">
              <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/[0.03] border border-black/[0.06]">
                <Search className="w-4 h-4 text-[#86868B]" />
                <input
                  type="text"
                  placeholder="호실명(예: 205, 205호), 건물, 유형, 태그, 층수로 검색..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent text-[13px] text-[#1D1D1F] focus:outline-none placeholder:text-[#86868B]"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="text-[#86868B] hover:text-[#1D1D1F]">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {searchQuery.trim() && (
                <div className="text-[12px] font-medium text-[#0071E3] whitespace-nowrap px-2">
                  검색 결과: <strong>{sortedRooms.length}개</strong> 호실
                </div>
              )}
            </div>

            <div className="flex-1 overflow-auto rounded-2xl border border-black/[0.06] bg-white">
              <table className="w-full min-w-[780px] text-left text-[12px] border-collapse">
                <thead className="sticky top-0 bg-[#F5F5F7] border-b border-black/[0.08] text-[#86868B] font-semibold text-[11px] select-none z-10 whitespace-nowrap">
                  <tr>
                    <th
                      onClick={() => handleSort('name')}
                      className={`px-3.5 py-2.5 cursor-pointer group/th hover:bg-black/[0.04] transition-colors whitespace-nowrap ${
                        sortField === 'name' ? 'text-[#0071E3] font-bold' : ''
                      }`}
                      title="클릭하여 호실명 정렬"
                    >
                      <div className="flex items-center gap-1">
                        <span>호실명</span>
                        {renderSortIndicator('name')}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('floor')}
                      className={`px-3 py-2.5 cursor-pointer group/th hover:bg-black/[0.04] transition-colors whitespace-nowrap ${
                        sortField === 'floor' ? 'text-[#0071E3] font-bold' : ''
                      }`}
                      title="클릭하여 위치/층 정렬"
                    >
                      <div className="flex items-center gap-1">
                        <span>위치/층</span>
                        {renderSortIndicator('floor')}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('capacity')}
                      className={`px-3 py-2.5 cursor-pointer group/th hover:bg-black/[0.04] transition-colors whitespace-nowrap ${
                        sortField === 'capacity' ? 'text-[#0071E3] font-bold' : ''
                      }`}
                      title="클릭하여 수용인원 정렬"
                    >
                      <div className="flex items-center gap-1">
                        <span>수용인원</span>
                        {renderSortIndicator('capacity')}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('type')}
                      className={`px-3 py-2.5 cursor-pointer group/th hover:bg-black/[0.04] transition-colors whitespace-nowrap ${
                        sortField === 'type' ? 'text-[#0071E3] font-bold' : ''
                      }`}
                      title="클릭하여 유형 정렬"
                    >
                      <div className="flex items-center gap-1">
                        <span>유형</span>
                        {renderSortIndicator('type')}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('isVisible')}
                      className={`px-3 py-2.5 text-center cursor-pointer group/th hover:bg-black/[0.04] transition-colors whitespace-nowrap ${
                        sortField === 'isVisible' ? 'text-[#0071E3] font-bold' : ''
                      }`}
                      title="클릭하여 시간표 뷰 상시 표시여부 정렬"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>시간표 뷰 상시 표시</span>
                        {renderSortIndicator('isVisible')}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('isBookable')}
                      className={`px-3 py-2.5 text-center cursor-pointer group/th hover:bg-black/[0.04] transition-colors whitespace-nowrap ${
                        sortField === 'isBookable' ? 'text-[#0071E3] font-bold' : ''
                      }`}
                      title="클릭하여 대관 신청 허용여부 정렬"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>대관 신청</span>
                        {renderSortIndicator('isBookable')}
                      </div>
                    </th>
                    <th
                      onClick={() => handleSort('equipment')}
                      className={`px-3 py-2.5 text-center cursor-pointer group/th hover:bg-black/[0.04] transition-colors whitespace-nowrap ${
                        sortField === 'equipment' ? 'text-[#0071E3] font-bold' : ''
                      }`}
                      title="클릭하여 구비 장비 정렬"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>장비 (빔/TV)</span>
                        {renderSortIndicator('equipment')}
                      </div>
                    </th>
                    <th className="px-3 py-2.5 whitespace-nowrap">태그</th>
                    <th className="px-3 py-2.5 text-right whitespace-nowrap">관리</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04]">
                  {sortedRooms.map(r => {
                    const isEditing = editingId === r.id;

                    if (isEditing) {
                      return (
                        <tr key={r.id} className="bg-blue-50/40 whitespace-nowrap">
                          <td className="px-3.5 py-2 whitespace-nowrap">
                            <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full min-w-[80px] px-2 py-1 rounded border border-blue-400 bg-white" />
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <div className="flex items-center gap-1 whitespace-nowrap">
                              <input type="text" value={editBuilding} onChange={e => setEditBuilding(e.target.value)} className="w-16 px-1.5 py-1 rounded border" />
                              <select value={editFloor} onChange={e => setEditFloor(Number(e.target.value))} className="px-1 py-1 rounded border">
                                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}층</option>)}
                              </select>
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <input type="number" value={editCapacity} onChange={e => setEditCapacity(Number(e.target.value))} className="w-16 px-1.5 py-1 rounded border" />
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <select value={editType} onChange={e => setEditType(e.target.value)} className="px-2 py-1 rounded border">
                              <option value="일반강의실">일반강의실</option>
                              <option value="컴퓨터실습실">컴퓨터실습실</option>
                              <option value="대형강의실">대형강의실</option>
                              <option value="중대형강의실">중대형강의실</option>
                              <option value="연구/세미나실">연구/세미나실</option>
                              <option value="설계실">설계실</option>
                            </select>
                          </td>
                          <td className="px-3 py-2 text-center whitespace-nowrap">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                              <input type="checkbox" checked={editIsVisible} onChange={e => setEditIsVisible(e.target.checked)} className="w-4 h-4 rounded text-[#0071E3]" />
                              <span className="text-[11px] whitespace-nowrap">{editIsVisible ? '노출' : '숨김'}</span>
                            </label>
                          </td>
                          <td className="px-3 py-2 text-center whitespace-nowrap">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                              <input type="checkbox" checked={editIsBookable} onChange={e => setEditIsBookable(e.target.checked)} className="w-4 h-4 rounded text-[#0071E3]" />
                              <span className="text-[11px] whitespace-nowrap">{editIsBookable ? '가능' : '불가'}</span>
                            </label>
                          </td>
                          <td className="px-3 py-2 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-2 whitespace-nowrap">
                              <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                                <input
                                  type="checkbox"
                                  checked={editHasProjector}
                                  onChange={e => setEditHasProjector(e.target.checked)}
                                  className="w-3.5 h-3.5 rounded text-[#0071E3]"
                                />
                                <span className="text-[11px]">빔</span>
                              </label>
                              <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                                <input
                                  type="checkbox"
                                  checked={editHasTv}
                                  onChange={e => setEditHasTv(e.target.checked)}
                                  className="w-3.5 h-3.5 rounded text-[#0071E3]"
                                />
                                <span className="text-[11px]">TV</span>
                              </label>
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <input type="text" value={editTagsStr} onChange={e => setEditTagsStr(e.target.value)} className="w-full min-w-[100px] px-2 py-1 rounded border" />
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                              <button onClick={() => handleSaveEdit(r.id)} className="apple-pressable p-1.5 rounded-lg bg-[#0071E3] text-white" title="저장">
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => setEditingId(null)} className="apple-pressable p-1.5 rounded-lg bg-black/10" title="취소">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={r.id} className="hover:bg-black/[0.015] transition-colors group">
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <div className="font-bold text-[#1D1D1F] tracking-tight flex items-center gap-1.5 whitespace-nowrap">
                            <span>{r.name}</span>
                            {r.type.includes('컴퓨터') && <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-blue-50 text-[#0071E3] whitespace-nowrap">전산실</span>}
                          </div>
                          <span className="text-[10px] text-[#86868B] font-mono">{r.code || r.id}</span>
                        </td>
                        <td className="px-3 py-3 text-[#6E6E73] whitespace-nowrap">{r.building} {r.floor}층</td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D1D1F] bg-black/[0.04] px-2.5 py-1 rounded-md whitespace-nowrap shrink-0">
                            <Users className="w-3.5 h-3.5 text-[#0071E3] shrink-0" />
                            <span className="whitespace-nowrap">{r.capacity}석</span>
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[#6E6E73] whitespace-nowrap">{r.type}</td>
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
                            <input type="checkbox" checked={r.isVisible !== false} onChange={e => onUpdateRoom(r.id, { isVisible: e.target.checked })} className="w-4 h-4 rounded text-[#0071E3] shrink-0 cursor-pointer" />
                            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1 transition-all whitespace-nowrap ${r.isVisible !== false ? 'bg-blue-50 text-[#0071E3]' : 'bg-gray-100 text-gray-500'}`}>
                              {r.isVisible !== false ? <><Eye className="w-3 h-3 shrink-0" /> 노출</> : <><EyeOff className="w-3 h-3 shrink-0" /> 숨김</>}
                            </span>
                          </label>
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
                            <input type="checkbox" checked={r.isBookable !== false} onChange={e => onUpdateRoom(r.id, { isBookable: e.target.checked })} className="w-4 h-4 rounded text-[#0071E3] shrink-0 cursor-pointer" />
                            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition-all whitespace-nowrap shrink-0 ${r.isBookable !== false ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                              {r.isBookable !== false ? '대관 가능' : '대관 불가'}
                            </span>
                          </label>
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onUpdateRoom(r.id, { hasProjector: !(r.hasProjector !== false) })}
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all border whitespace-nowrap ${
                                r.hasProjector !== false
                                  ? 'bg-blue-50 text-[#0071E3] border-blue-200 shadow-sm'
                                  : 'bg-black/[0.03] text-gray-400 border-transparent hover:bg-black/[0.06]'
                              }`}
                              title="클릭하여 빔프로젝터 구비 여부 토글"
                            >
                              <Projector className="w-3 h-3 shrink-0" />
                              <span>빔</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateRoom(r.id, { hasTv: !r.hasTv })}
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all border whitespace-nowrap ${
                                r.hasTv
                                  ? 'bg-purple-50 text-purple-700 border-purple-200 shadow-sm'
                                  : 'bg-black/[0.03] text-gray-400 border-transparent hover:bg-black/[0.06]'
                              }`}
                              title="클릭하여 TV/디스플레이 구비 여부 토글"
                            >
                              <Tv className="w-3 h-3 shrink-0" />
                              <span>TV</span>
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {r.tags.map((t, idx) => <span key={idx} className="text-[10px] px-1.5 py-0.2 bg-black/[0.04] text-[#86868B] rounded whitespace-nowrap">#{t}</span>)}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100 whitespace-nowrap">
                            <button onClick={() => handleStartEdit(r)} className="apple-pressable p-1.5 rounded-lg text-[#0071E3] hover:bg-blue-50" title="강의실 수정">
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleDelete(r)} className="apple-pressable p-1.5 rounded-lg text-red-500 hover:bg-red-50" title="강의실 삭제">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {sortedRooms.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-[#86868B]">검색 조건에 맞는 강의실이 없습니다.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 pt-3 border-t border-black/[0.06] flex items-center justify-between text-[12px] text-[#86868B] shrink-0">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#0071E3]" />
                <span>'상시 노출'로 설정된 강의실만 메트릭스 시간표 뷰에 표시되어 한눈에 편리하게 검토할 수 있습니다.</span>
              </div>
              <button onClick={handleCloseModal} className="apple-pressable px-4 py-1.5 rounded-xl bg-black/[0.06] hover:bg-black/[0.1] text-[#1D1D1F] font-semibold transition-colors">
                닫기
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
