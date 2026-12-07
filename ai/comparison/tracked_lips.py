"""Retarget tracked inner and outer lip contours onto the character's own photographs."""
import numpy as np

def contours(points, columns):
    outer,inner=points[:14],points[14:]
    left,right=outer[13],outer[7]
    def curve(vertices):
        vertices=np.array(vertices)
        order=np.argsort(vertices[:,0])
        return np.interp(columns,vertices[order,0],vertices[order,1])
    top=curve([left,*outer[:8]])
    bottom=curve([left,*outer[12:6:-1]])
    inner_top=curve([left,*inner[:3],right])
    inner_bottom=curve([left,*inner[5:2:-1],right])
    return top,inner_top,np.maximum(inner_top,inner_bottom),bottom

def render(frame,roi,mx,my,poses,targets,textures,sample,edge_mask,single_plate=False):
    left,right=targets[13,0],targets[7,0]
    top,it,ib,bottom=contours(targets,mx)
    gap=np.maximum(ib-it,0)
    aperture=gap.max()
    width=right-left
    span=poses[0,7,0]-poses[0,13,0]
    # Rounded and spread lips need different reference textures.
    rounded=np.clip((.91-width/span)/.20,0,1)
    opened=np.clip((aperture-1.7)/7,0,1)
    weights=[(1-opened)*(1-rounded),opened*(1-.8*rounded),rounded*(1-.2*opened)]
    if single_plate:
        # A single photographed set of teeth and lips is warped onto every pose.
        weights=[0.,1.,0.]
    result=np.zeros((*mx.shape,3))
    for pose,texture,weight in zip(poses,textures,weights):
        if weight<1e-5: continue
        sx=pose[13,0]+(mx-left)*(pose[7,0]-pose[13,0])/(right-left)
        st,sit,sib,sb=contours(pose,sx)
        # Attach the maxillary teeth to the upper lip, and let the jaw uncover them.
        source_gap=np.maximum(0,sib-sit)
        exposed=np.clip(my-it,0,gap)
        tooth_band=np.minimum(6.0,.32*np.minimum(gap,source_gap))
        # Keep the visible edge of the upper teeth stable. Distribute extra
        # aperture through the tongue/cavity without duplicating a scanline.
        rest=np.clip((exposed-tooth_band)/np.maximum(.05,gap-tooth_band),0,1)
        inside=sit+np.minimum(exposed,tooth_band)+rest*(source_gap-tooth_band)
        sy=np.select([my<top,my<it,my<ib,my<bottom],
            [my+st-top,st+(my-top)*(sit-st)/np.maximum(1,it-top),inside,
             sib+(my-ib)*(sb-sib)/np.maximum(1,bottom-ib)],default=my+sb-bottom)
        result+=weight*sample(sx,sy,texture)
    result/=sum(weights)
    frame[roi]=frame[roi]*(1-edge_mask[...,None])+result*edge_mask[...,None]
